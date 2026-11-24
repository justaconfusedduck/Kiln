from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user
from app.db import get_db
from app.models import Dish, Order, OrderItem, RecipeItem, User
from app.schemas import Nutrients, OrderCreate, OrderItemCreate, OrderItemOut, OrderOut
from app.services.nutrition import (
    calculate_customised_dish,
    scale_nutrients,
    sum_nutrients,
)

router = APIRouter(prefix="/api/orders", tags=["orders"])


def build_order_from_items(
    db: Session,
    user_id: int,
    items: list[OrderItemCreate],
    booking_id: int | None = None,
    expected_restaurant_id: int | None = None,
) -> Order:
    """Shared transactional helper used by POST /api/orders and Stage 3 pre-order bookings."""
    dish_ids = {i.dish_id for i in items}
    dishes = (
        db.scalars(
            select(Dish)
            .where(Dish.id.in_(dish_ids))
            .options(joinedload(Dish.recipe_items).joinedload(RecipeItem.ingredient))
        )
        .unique()
        .all()
    )
    dish_by_id = {d.id: d for d in dishes}

    order_items: list[OrderItem] = []
    total_price = 0
    nutrient_chunks: list[dict[str, float]] = []
    restaurant_ids: set[int] = set()

    for req_item in items:
        dish = dish_by_id.get(req_item.dish_id)
        if not dish or not dish.is_active:
            raise HTTPException(
                status_code=404, detail=f"Dish {req_item.dish_id} not available"
            )
        restaurant_ids.add(dish.restaurant_id)
        try:
            calc = calculate_customised_dish(
                dish,
                portion=req_item.portion,
                removed_ingredient_ids=req_item.removed_ingredient_ids,
            )
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc))

        snapshot = {
            "dish_name": calc.dish_name,
            "portion": calc.portion,
            "removed_ingredients": calc.removed_ingredients,
            "unit_price_paise": calc.unit_price_paise,
            "nutrients_estimated": calc.nutrients_estimated,
            "verified_allergens": calc.verified_allergens,
        }
        order_items.append(
            OrderItem(
                dish_id=dish.id,
                quantity=req_item.quantity,
                snapshot=snapshot,
            )
        )
        total_price += calc.unit_price_paise * req_item.quantity
        nutrient_chunks.append(
            scale_nutrients(calc.nutrients_estimated, req_item.quantity)
        )

    if len(restaurant_ids) != 1:
        raise HTTPException(
            status_code=422, detail="All items in an order must belong to one restaurant"
        )
    restro_id = next(iter(restaurant_ids))
    if expected_restaurant_id is not None and restro_id != expected_restaurant_id:
        raise HTTPException(
            status_code=422,
            detail="Pre-order dishes must belong to the same restaurant as the booked table",
        )

    order = Order(
        user_id=user_id,
        restaurant_id=restro_id,
        booking_id=booking_id,
        total_price_paise=total_price,
        total_nutrients_snapshot=sum_nutrients(nutrient_chunks),
        items=order_items,
    )
    db.add(order)
    return order


def serialize_order(order: Order) -> OrderOut:
    return OrderOut(
        id=order.id,
        restaurant_id=order.restaurant_id,
        restaurant_name=order.restaurant.name if order.restaurant else "",
        booking_id=order.booking_id,
        total_price_paise=order.total_price_paise,
        total_nutrients_snapshot=Nutrients(**order.total_nutrients_snapshot),
        created_at=order.created_at,
        items=[
            OrderItemOut(
                id=it.id,
                dish_id=it.dish_id,
                quantity=it.quantity,
                snapshot=it.snapshot,
            )
            for it in order.items
        ],
    )


@router.post("", response_model=OrderOut, status_code=201)
def create_order(
    payload: OrderCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = build_order_from_items(db, user.id, payload.items)
    db.commit()
    loaded = db.scalar(
        select(Order)
        .where(Order.id == order.id)
        .options(joinedload(Order.items), joinedload(Order.restaurant))
    )
    return serialize_order(loaded or order)


@router.get("", response_model=list[OrderOut])
def list_orders(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    orders = (
        db.scalars(
            select(Order)
            .where(Order.user_id == user.id)
            .options(joinedload(Order.items), joinedload(Order.restaurant))
            .order_by(Order.created_at.desc())
        )
        .unique()
        .all()
    )
    return [serialize_order(o) for o in orders]
