from collections import defaultdict

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.db import get_db
from app.models import Dish, RecipeItem, Restaurant
from app.schemas import (
    BuilderRequest,
    BuilderResponse,
    ClosestGapOption,
    MealDishSummary,
    MealSuggestion,
    Nutrients,
    RestaurantMatchOut,
    RestaurantOut,
)
from app.services.builder import BuilderCriteria, CandidateDish, suggest_meals
from app.services.nutrition import compute_dish_derived, dish_to_recipe_entries

router = APIRouter(prefix="/api/builder", tags=["builder"])


def _dish_summary(d: CandidateDish) -> MealDishSummary:
    return MealDishSummary(
        id=d.id,
        name=d.name,
        role=d.role,
        price_paise=d.price_paise,
        spice_level=d.spice_level,
        nutrients_estimated=Nutrients(**d.nutrients_estimated),
    )


@router.post("/suggest", response_model=BuilderResponse)
def suggest(payload: BuilderRequest, db: Session = Depends(get_db)):
    restro_stmt = select(Restaurant).where(Restaurant.is_active.is_(True))
    if payload.restaurant_id is not None:
        restro_stmt = restro_stmt.where(Restaurant.id == payload.restaurant_id)
    restaurants = db.scalars(restro_stmt.order_by(Restaurant.id)).all()
    if not restaurants:
        return BuilderResponse(suggestions=[], recommended_restaurants=[], closest_option=None)

    restro_by_id = {r.id: r for r in restaurants}
    dishes = (
        db.scalars(
            select(Dish)
            .where(Dish.is_active.is_(True), Dish.restaurant_id.in_(restro_by_id.keys()))
            .options(joinedload(Dish.recipe_items).joinedload(RecipeItem.ingredient))
        )
        .unique()
        .all()
    )

    by_restro: dict[int, list[CandidateDish]] = defaultdict(list)
    for dish in dishes:
        derived = compute_dish_derived(dish_to_recipe_entries(dish))
        r = restro_by_id[dish.restaurant_id]
        by_restro[dish.restaurant_id].append(
            CandidateDish(
                id=dish.id,
                name=dish.name,
                role=dish.role,
                price_paise=dish.base_price_paise,
                spice_level=dish.spice_level,
                nutrients_estimated=derived.nutrients_estimated,
                is_veg=derived.is_veg,
                is_vegan=derived.is_vegan,
                is_jain=derived.is_jain,
                is_gluten_free=derived.is_gluten_free,
                verified_allergens=tuple(derived.verified_allergens),
                allergen_verified=derived.allergen_verified,
                restaurant_id=r.id,
                restaurant_name=r.name,
            )
        )

    criteria = BuilderCriteria(
        diet=payload.diet,
        excluded_allergens=tuple(payload.excluded_allergens),
        budget_paise=payload.budget_paise,
        min_protein_g=payload.min_protein_g,
        max_calories=payload.max_calories,
        high_protein=payload.high_protein,
        lighter=payload.lighter,
        spice_preference=payload.spice_preference,
        limit=payload.limit,
    )

    all_suggestions: list[MealSuggestion] = []
    restro_matches: list[RestaurantMatchOut] = []
    closest_candidates: list[ClosestGapOption] = []

    # Run meal builder independently per restaurant so every meal comes from one kitchen
    for r in restaurants:
        cands = by_restro.get(r.id, [])
        if not cands:
            continue
        res = suggest_meals(cands, criteria)
        r_suggestions = [
            MealSuggestion(
                restaurant_id=r.id,
                restaurant_name=r.name,
                dishes=[_dish_summary(d) for d in s["dishes"]],
                total_price_paise=s["total_price_paise"],
                nutrients_estimated=Nutrients(**s["nutrients_estimated"]),
                score=s["score"],
                reasons=s["reasons"],
                verified_allergens=s["verified_allergens"],
            )
            for s in res["suggestions"]
        ]
        if r_suggestions:
            all_suggestions.extend(r_suggestions)
            prices = [c.price_paise for c in cands]
            restro_matches.append(
                RestaurantMatchOut(
                    restaurant=RestaurantOut(
                        id=r.id,
                        slug=r.slug,
                        name=r.name,
                        cuisine=r.cuisine,
                        area=r.area,
                        description=r.description,
                        image_url=r.image_url,
                        dish_count=len(cands),
                        min_price_paise=min(prices),
                        max_price_paise=max(prices),
                    ),
                    best_meal=r_suggestions[0],
                    matching_meals_count=len(r_suggestions),
                )
            )
        elif res["closest_option"]:
            co = res["closest_option"]
            closest_candidates.append(
                ClosestGapOption(
                    restaurant_id=r.id,
                    restaurant_name=r.name,
                    dishes=[_dish_summary(d) for d in co["dishes"]],
                    total_price_paise=co["total_price_paise"],
                    nutrients_estimated=Nutrients(**co["nutrients_estimated"]),
                    missed=co["missed"],
                )
            )

    all_suggestions.sort(key=lambda s: (-s.score, s.total_price_paise))
    restro_matches.sort(key=lambda m: (-m.best_meal.score, m.best_meal.total_price_paise))

    closest = None
    if not all_suggestions and closest_candidates:
        closest = min(closest_candidates, key=lambda c: c.total_price_paise)

    return BuilderResponse(
        suggestions=all_suggestions[: payload.limit],
        recommended_restaurants=restro_matches,
        closest_option=closest,
    )
