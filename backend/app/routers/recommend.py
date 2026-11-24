from collections import Counter

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user
from app.db import get_db
from app.models import Dish, Order, OrderItem, RecipeItem, User
from app.schemas import (
    Nutrients,
    RecommendationColumn,
    RecommendationCompareOut,
    RecommendedDishOut,
)
from app.services.builder import CandidateDish
from app.services.nutrition import NUTRIENT_KEYS, compute_dish_derived, dish_to_recipe_entries
from app.services.recommend import ScoredPick, build_recommendation_comparison

router = APIRouter(prefix="/api/recommendations", tags=["recommendations"])


def _to_out(p: ScoredPick) -> RecommendedDishOut:
    return RecommendedDishOut(
        dish_id=p.dish.id,
        restaurant_id=p.dish.restaurant_id,
        restaurant_name=p.dish.restaurant_name,
        name=p.dish.name,
        role=p.dish.role,
        price_paise=p.dish.price_paise,
        nutrients_estimated=Nutrients(**p.dish.nutrients_estimated),
        score=p.score,
        reason=p.reason,
        violates_hard_rules=p.violates_hard_rules,
    )


@router.get("/compare", response_model=RecommendationCompareOut)
def compare_recommendations(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    dishes = (
        db.scalars(
            select(Dish)
            .where(Dish.is_active.is_(True))
            .options(
                joinedload(Dish.restaurant),
                joinedload(Dish.recipe_items).joinedload(RecipeItem.ingredient),
            )
        )
        .unique()
        .all()
    )
    candidates: list[CandidateDish] = []
    for d in dishes:
        derived = compute_dish_derived(dish_to_recipe_entries(d))
        candidates.append(
            CandidateDish(
                id=d.id,
                name=d.name,
                role=d.role,
                price_paise=d.base_price_paise,
                spice_level=d.spice_level,
                nutrients_estimated=derived.nutrients_estimated,
                is_veg=derived.is_veg,
                is_vegan=derived.is_vegan,
                is_jain=derived.is_jain,
                is_gluten_free=derived.is_gluten_free,
                verified_allergens=tuple(derived.verified_allergens),
                allergen_verified=derived.allergen_verified,
                restaurant_id=d.restaurant_id,
                restaurant_name=d.restaurant.name if d.restaurant else "",
            )
        )

    global_counts: Counter[int] = Counter()
    for dish_id, total_qty in db.execute(
        select(OrderItem.dish_id, func.sum(OrderItem.quantity))
        .where(OrderItem.dish_id.is_not(None))
        .group_by(OrderItem.dish_id)
    ):
        if dish_id is not None:
            global_counts[dish_id] = int(total_qty)

    user_orders = (
        db.scalars(
            select(Order)
            .where(Order.user_id == user.id)
            .options(joinedload(Order.items))
            .order_by(Order.created_at.desc())
        )
        .unique()
        .all()
    )
    user_counts: Counter[int] = Counter()
    for o in user_orders:
        for it in o.items:
            if it.dish_id is not None:
                user_counts[it.dish_id] += it.quantity

    recent_7 = user_orders[:7]
    recent_avg = {k: 0.0 for k in NUTRIENT_KEYS}
    if recent_7:
        for k in NUTRIENT_KEYS:
            recent_avg[k] = round(
                sum(float(o.total_nutrients_snapshot.get(k, 0.0)) for o in recent_7)
                / len(recent_7),
                1,
            )

    comp = build_recommendation_comparison(
        dishes=candidates,
        prefs=user.saved_preferences or {},
        user_dish_counts=user_counts,
        global_dish_counts=global_counts,
        recent_avg=recent_avg,
    )

    return RecommendationCompareOut(
        rule_based=RecommendationColumn(
            dishes=[_to_out(p) for p in comp["rule_based"]["dishes"]],
            hard_rule_violations=comp["rule_based"]["hard_rule_violations"],
            avg_goal_fit=comp["rule_based"]["avg_goal_fit"],
        ),
        popular=RecommendationColumn(
            dishes=[_to_out(p) for p in comp["popular"]["dishes"]],
            hard_rule_violations=comp["popular"]["hard_rule_violations"],
            avg_goal_fit=comp["popular"]["avg_goal_fit"],
        ),
        recent_avg_nutrients=Nutrients(**recent_avg),
    )
