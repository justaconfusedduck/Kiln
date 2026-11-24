from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.auth import require_admin
from app.db import get_db
from app.models import (
    Booking,
    DiningTable,
    Dish,
    DishReview,
    Ingredient,
    Order,
    RecipeItem,
    Restaurant,
    RestaurantReview,
    User,
)
from app.schemas import (
    AdminBookingItem,
    AdminOrderItem,
    AdminOverviewOut,
    CustomiseRequest,
    CustomiseResponse,
    DishIn,
    DishOut,
    FloorPlanElement,
    IngredientIn,
    IngredientOut,
    Nutrients,
    RecipeItemOut,
    RestaurantOut,
)
from app.services.nutrition import (
    calculate_customised_dish,
    compute_dish_derived,
    dish_to_recipe_entries,
)

router = APIRouter(tags=["menu"])


def serialize_dish(
    dish: Dish, rating_info: tuple[float | None, int] = (None, 0)
) -> DishOut:
    entries = dish_to_recipe_entries(dish)
    derived = compute_dish_derived(entries)
    avg_rating, review_count = rating_info
    return DishOut(
        id=dish.id,
        restaurant_id=dish.restaurant_id,
        restaurant_name=dish.restaurant.name if dish.restaurant else "",
        name=dish.name,
        description=dish.description,
        image_url=dish.image_url,
        role=dish.role,  # type: ignore[arg-type]
        base_price_paise=dish.base_price_paise,
        portion_label=dish.portion_label,
        allow_half_portion=dish.allow_half_portion,
        spice_level=dish.spice_level,
        is_active=dish.is_active,
        nutrients_estimated=Nutrients(**derived.nutrients_estimated),
        is_veg=derived.is_veg,
        is_vegan=derived.is_vegan,
        is_jain=derived.is_jain,
        is_gluten_free=derived.is_gluten_free,
        verified_allergens=derived.verified_allergens,
        allergen_verified=derived.allergen_verified,
        avg_rating=avg_rating,
        review_count=review_count,
        recipe_items=[
            RecipeItemOut(
                ingredient_id=e.ingredient.id,
                ingredient_name=e.ingredient.name,
                quantity=e.quantity,
                unit=e.ingredient.unit,
                is_removable=e.is_removable,
                default_price_delta_paise=e.ingredient.default_price_delta_paise,
            )
            for e in entries
        ],
    )


def _serialize_ingredient(ing: Ingredient) -> IngredientOut:
    return IngredientOut(
        id=ing.id,
        name=ing.name,
        unit=ing.unit,  # type: ignore[arg-type]
        per_100_unit_nutrients=Nutrients(**ing.per_100_unit_nutrients),
        is_veg=ing.is_veg,
        is_vegan=ing.is_vegan,
        is_jain=ing.is_jain,
        is_gluten_free=ing.is_gluten_free,
        allergens=list(ing.allergens or []),
        allergen_verified=ing.allergen_verified,
        default_price_delta_paise=ing.default_price_delta_paise,
    )


def _load_dish(db: Session, dish_id: int) -> Dish:
    dish = db.scalar(
        select(Dish)
        .where(Dish.id == dish_id)
        .options(
            joinedload(Dish.restaurant),
            joinedload(Dish.recipe_items).joinedload(RecipeItem.ingredient),
        )
    )
    if not dish:
        raise HTTPException(status_code=404, detail="Dish not found")
    return dish


def _require_admin_restaurant(admin: User) -> int:
    if admin.restaurant_id is None:
        raise HTTPException(
            status_code=403, detail="Admin account is not assigned to a restaurant"
        )
    return admin.restaurant_id


@router.get("/api/restaurants", response_model=list[RestaurantOut])
def list_restaurants(db: Session = Depends(get_db)):
    rows = db.execute(
        select(
            Restaurant,
            func.count(Dish.id).label("dish_count"),
            func.coalesce(func.min(Dish.base_price_paise), 0).label("min_p"),
            func.coalesce(func.max(Dish.base_price_paise), 0).label("max_p"),
        )
        .outerjoin(Dish, (Dish.restaurant_id == Restaurant.id) & Dish.is_active.is_(True))
        .where(Restaurant.is_active.is_(True))
        .group_by(Restaurant.id)
        .order_by(Restaurant.id)
    ).all()
    restro_ratings: dict[int, tuple[float | None, int]] = {}
    for rid, avg_r, cnt_r in db.execute(
        select(
            RestaurantReview.restaurant_id,
            func.avg(RestaurantReview.rating),
            func.count(RestaurantReview.id),
        ).group_by(RestaurantReview.restaurant_id)
    ):
        restro_ratings[rid] = (round(float(avg_r), 1), int(cnt_r))

    return [
        RestaurantOut(
            id=r.id,
            slug=r.slug,
            name=r.name,
            cuisine=r.cuisine,
            area=r.area,
            description=r.description,
            image_url=r.image_url,
            dish_count=int(cnt),
            min_price_paise=int(min_p),
            max_price_paise=int(max_p),
            avg_rating=restro_ratings.get(r.id, (None, 0))[0],
            review_count=restro_ratings.get(r.id, (None, 0))[1],
            floor_plan_elements=[
                FloorPlanElement(**el) for el in (r.floor_plan_elements or [])
            ],
        )
        for r, cnt, min_p, max_p in rows
    ]


@router.get("/api/menu/dishes", response_model=list[DishOut])
def list_dishes(
    restaurant_id: int | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    stmt = (
        select(Dish)
        .where(Dish.is_active.is_(True))
        .options(
            joinedload(Dish.restaurant),
            joinedload(Dish.recipe_items).joinedload(RecipeItem.ingredient),
        )
        .order_by(Dish.restaurant_id, Dish.role, Dish.name)
    )
    if restaurant_id is not None:
        stmt = stmt.where(Dish.restaurant_id == restaurant_id)
    if q and q.strip():
        pat = f"%{q.strip()}%"
        stmt = stmt.where(or_(Dish.name.ilike(pat), Dish.description.ilike(pat)))
    dishes = db.scalars(stmt).unique().all()

    dish_ids = [d.id for d in dishes]
    dish_ratings: dict[int, tuple[float | None, int]] = {}
    if dish_ids:
        for did, avg_r, cnt_r in db.execute(
            select(
                DishReview.dish_id,
                func.avg(DishReview.rating),
                func.count(DishReview.id),
            )
            .where(DishReview.dish_id.in_(dish_ids))
            .group_by(DishReview.dish_id)
        ):
            dish_ratings[did] = (round(float(avg_r), 1), int(cnt_r))

    return [serialize_dish(d, dish_ratings.get(d.id, (None, 0))) for d in dishes]


@router.post("/api/menu/dishes/{dish_id}/calculate", response_model=CustomiseResponse)
def calculate_dish(
    dish_id: int, payload: CustomiseRequest, db: Session = Depends(get_db)
):
    dish = _load_dish(db, dish_id)
    try:
        res = calculate_customised_dish(
            dish,
            portion=payload.portion,
            removed_ingredient_ids=payload.removed_ingredient_ids,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return CustomiseResponse(
        dish_id=dish.id,
        dish_name=res.dish_name,
        portion=res.portion,  # type: ignore[arg-type]
        removed_ingredients=res.removed_ingredients,
        unit_price_paise=res.unit_price_paise,
        nutrients_estimated=Nutrients(**res.nutrients_estimated),
        verified_allergens=res.verified_allergens,
        allergen_verified=res.allergen_verified,
    )


# --- Admin: Shared Global Ingredients ---
@router.get("/api/admin/ingredients", response_model=list[IngredientOut])
def admin_list_ingredients(
    _: User = Depends(require_admin), db: Session = Depends(get_db)
):
    ings = db.scalars(select(Ingredient).order_by(Ingredient.name)).all()
    return [_serialize_ingredient(i) for i in ings]


@router.post("/api/admin/ingredients", response_model=IngredientOut, status_code=201)
def admin_create_ingredient(
    payload: IngredientIn,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ing = Ingredient(
        name=payload.name.strip(),
        unit=payload.unit,
        per_100_unit_nutrients=payload.per_100_unit_nutrients.model_dump(),
        is_veg=payload.is_veg,
        is_vegan=payload.is_vegan,
        is_jain=payload.is_jain,
        is_gluten_free=payload.is_gluten_free,
        allergens=[a.strip().lower() for a in payload.allergens if a.strip()],
        allergen_verified=payload.allergen_verified,
        default_price_delta_paise=payload.default_price_delta_paise,
    )
    db.add(ing)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Ingredient name already exists")
    db.refresh(ing)
    return _serialize_ingredient(ing)


@router.put("/api/admin/ingredients/{ingredient_id}", response_model=IngredientOut)
def admin_update_ingredient(
    ingredient_id: int,
    payload: IngredientIn,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ing = db.get(Ingredient, ingredient_id)
    if not ing:
        raise HTTPException(status_code=404, detail="Ingredient not found")
    ing.name = payload.name.strip()
    ing.unit = payload.unit
    ing.per_100_unit_nutrients = payload.per_100_unit_nutrients.model_dump()
    ing.is_veg = payload.is_veg
    ing.is_vegan = payload.is_vegan
    ing.is_jain = payload.is_jain
    ing.is_gluten_free = payload.is_gluten_free
    ing.allergens = [a.strip().lower() for a in payload.allergens if a.strip()]
    ing.allergen_verified = payload.allergen_verified
    ing.default_price_delta_paise = payload.default_price_delta_paise
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Ingredient name already exists")
    db.refresh(ing)
    return _serialize_ingredient(ing)


# --- Admin: Restaurant-Scoped Dishes ---
@router.get("/api/admin/dishes", response_model=list[DishOut])
def admin_list_dishes(
    admin: User = Depends(require_admin), db: Session = Depends(get_db)
):
    restro_id = _require_admin_restaurant(admin)
    dishes = (
        db.scalars(
            select(Dish)
            .where(Dish.restaurant_id == restro_id)
            .options(
                joinedload(Dish.restaurant),
                joinedload(Dish.recipe_items).joinedload(RecipeItem.ingredient),
            )
            .order_by(Dish.role, Dish.name)
        )
        .unique()
        .all()
    )
    return [serialize_dish(d) for d in dishes]


@router.post("/api/admin/dishes", response_model=DishOut, status_code=201)
def admin_create_dish(
    payload: DishIn,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    restro_id = _require_admin_restaurant(admin)
    dish = Dish(
        restaurant_id=restro_id,
        name=payload.name.strip(),
        description=payload.description,
        image_url=payload.image_url.strip(),
        role=payload.role,
        base_price_paise=payload.base_price_paise,
        portion_label=payload.portion_label,
        allow_half_portion=payload.allow_half_portion,
        spice_level=payload.spice_level,
        is_active=payload.is_active,
    )
    for ri in payload.recipe_items:
        dish.recipe_items.append(
            RecipeItem(
                ingredient_id=ri.ingredient_id,
                quantity=Decimal(str(ri.quantity)),
                is_removable=ri.is_removable,
            )
        )
    db.add(dish)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Duplicate dish name or invalid/duplicate ingredient",
        )
    return serialize_dish(_load_dish(db, dish.id))


@router.put("/api/admin/dishes/{dish_id}", response_model=DishOut)
def admin_update_dish(
    dish_id: int,
    payload: DishIn,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    restro_id = _require_admin_restaurant(admin)
    dish = _load_dish(db, dish_id)
    if dish.restaurant_id != restro_id:
        raise HTTPException(
            status_code=403, detail="Cannot edit dishes belonging to another restaurant"
        )
    dish.name = payload.name.strip()
    dish.description = payload.description
    dish.image_url = payload.image_url.strip()
    dish.role = payload.role
    dish.base_price_paise = payload.base_price_paise
    dish.portion_label = payload.portion_label
    dish.allow_half_portion = payload.allow_half_portion
    dish.spice_level = payload.spice_level
    dish.is_active = payload.is_active

    dish.recipe_items.clear()
    db.flush()
    for ri in payload.recipe_items:
        dish.recipe_items.append(
            RecipeItem(
                ingredient_id=ri.ingredient_id,
                quantity=Decimal(str(ri.quantity)),
                is_removable=ri.is_removable,
            )
        )
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Duplicate dish name or invalid/duplicate ingredient",
        )
    db.expire_all()
    return serialize_dish(_load_dish(db, dish.id))


@router.get("/api/admin/overview", response_model=AdminOverviewOut)
def admin_overview(
    admin: User = Depends(require_admin), db: Session = Depends(get_db)
):
    restro_id = _require_admin_restaurant(admin)
    r = db.get(Restaurant, restro_id)
    if not r:
        raise HTTPException(status_code=404, detail="Restaurant not found")

    dish_count = int(
        db.scalar(
            select(func.count(Dish.id)).where(
                Dish.restaurant_id == restro_id, Dish.is_active.is_(True)
            )
        )
        or 0
    )
    min_p, max_p = db.execute(
        select(
            func.coalesce(func.min(Dish.base_price_paise), 0),
            func.coalesce(func.max(Dish.base_price_paise), 0),
        ).where(Dish.restaurant_id == restro_id, Dish.is_active.is_(True))
    ).one()
    table_count = int(
        db.scalar(
            select(func.count(DiningTable.id)).where(
                DiningTable.restaurant_id == restro_id, DiningTable.is_active.is_(True)
            )
        )
        or 0
    )
    avg_r, cnt_r = db.execute(
        select(
            func.avg(RestaurantReview.rating), func.count(RestaurantReview.id)
        ).where(RestaurantReview.restaurant_id == restro_id)
    ).one()

    bookings = (
        db.scalars(
            select(Booking)
            .join(DiningTable, DiningTable.id == Booking.table_id)
            .where(DiningTable.restaurant_id == restro_id)
            .options(joinedload(Booking.table))
            .order_by(Booking.created_at.desc())
            .limit(20)
        )
        .unique()
        .all()
    )
    confirmed_bookings = int(
        db.scalar(
            select(func.count(Booking.id))
            .join(DiningTable, DiningTable.id == Booking.table_id)
            .where(
                DiningTable.restaurant_id == restro_id,
                Booking.status == "confirmed",
            )
        )
        or 0
    )

    orders = (
        db.scalars(
            select(Order)
            .where(Order.restaurant_id == restro_id)
            .options(joinedload(Order.items))
            .order_by(Order.created_at.desc())
            .limit(20)
        )
        .unique()
        .all()
    )
    total_orders, total_revenue = db.execute(
        select(
            func.count(Order.id), func.coalesce(func.sum(Order.total_price_paise), 0)
        ).where(Order.restaurant_id == restro_id)
    ).one()

    user_ids = {b.user_id for b in bookings} | {o.user_id for o in orders}
    email_by_id: dict[int, str] = {}
    if user_ids:
        for uid, em in db.execute(select(User.id, User.email).where(User.id.in_(user_ids))):
            email_by_id[uid] = em

    return AdminOverviewOut(
        restaurant=RestaurantOut(
            id=r.id,
            slug=r.slug,
            name=r.name,
            cuisine=r.cuisine,
            area=r.area,
            description=r.description,
            image_url=r.image_url,
            dish_count=dish_count,
            min_price_paise=int(min_p),
            max_price_paise=int(max_p),
            avg_rating=round(float(avg_r), 1) if avg_r is not None else None,
            review_count=int(cnt_r),
            floor_plan_elements=[
                FloorPlanElement(**el) for el in (r.floor_plan_elements or [])
            ],
        ),
        total_dishes=dish_count,
        total_tables=table_count,
        confirmed_bookings=confirmed_bookings,
        total_orders=int(total_orders),
        total_revenue_paise=int(total_revenue),
        recent_bookings=[
            AdminBookingItem(
                id=b.id,
                table_label=b.table.label if b.table else f"T{b.table_id}",
                user_email=email_by_id.get(b.user_id, "diner"),
                party_size=b.party_size,
                start_time=b.slot_range.lower,
                end_time=b.slot_range.upper,
                status=b.status,
            )
            for b in bookings
        ],
        recent_orders=[
            AdminOrderItem(
                id=o.id,
                user_email=email_by_id.get(o.user_id, "diner"),
                total_price_paise=o.total_price_paise,
                item_summary=", ".join(
                    f"{it.quantity}× {it.snapshot.get('dish_name', 'Dish')}"
                    for it in o.items
                ),
                created_at=o.created_at,
            )
            for o in orders
        ],
    )
