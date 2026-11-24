from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user
from app.db import get_db
from app.models import (
    Dish,
    DishReview,
    Order,
    OrderItem,
    Restaurant,
    RestaurantReview,
    User,
)
from app.schemas import ReviewIn, ReviewOut, ReviewSummaryOut

router = APIRouter(tags=["reviews"])


def _summarize(rows) -> ReviewSummaryOut:
    items = [
        ReviewOut(
            id=r.id,
            user_email=r.user.email if r.user else "diner",
            rating=r.rating,
            comment=r.comment,
            created_at=r.created_at,
        )
        for r in rows
    ]
    avg = round(sum(i.rating for i in items) / len(items), 1) if items else None
    return ReviewSummaryOut(avg_rating=avg, count=len(items), reviews=items)


@router.get("/api/restaurants/{restaurant_id}/reviews", response_model=ReviewSummaryOut)
def get_restaurant_reviews(restaurant_id: int, db: Session = Depends(get_db)):
    if not db.get(Restaurant, restaurant_id):
        raise HTTPException(status_code=404, detail="Restaurant not found")
    rows = (
        db.scalars(
            select(RestaurantReview)
            .where(RestaurantReview.restaurant_id == restaurant_id)
            .options(joinedload(RestaurantReview.user))
            .order_by(RestaurantReview.created_at.desc())
        )
        .unique()
        .all()
    )
    return _summarize(rows)


@router.post("/api/restaurants/{restaurant_id}/reviews", response_model=ReviewSummaryOut)
def upsert_restaurant_review(
    restaurant_id: int,
    payload: ReviewIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not db.get(Restaurant, restaurant_id):
        raise HTTPException(status_code=404, detail="Restaurant not found")

    has_ordered = db.scalar(
        select(Order.id)
        .where(Order.user_id == user.id, Order.restaurant_id == restaurant_id)
        .limit(1)
    )
    if not has_ordered:
        raise HTTPException(
            status_code=403,
            detail="You can only rate restaurants you have ordered from.",
        )

    existing = db.scalar(
        select(RestaurantReview).where(
            RestaurantReview.restaurant_id == restaurant_id,
            RestaurantReview.user_id == user.id,
        )
    )
    if existing:
        existing.rating = payload.rating
        existing.comment = payload.comment.strip()
    else:
        db.add(
            RestaurantReview(
                restaurant_id=restaurant_id,
                user_id=user.id,
                rating=payload.rating,
                comment=payload.comment.strip(),
            )
        )
    db.commit()
    return get_restaurant_reviews(restaurant_id, db)


@router.get("/api/dishes/{dish_id}/reviews", response_model=ReviewSummaryOut)
def get_dish_reviews(dish_id: int, db: Session = Depends(get_db)):
    if not db.get(Dish, dish_id):
        raise HTTPException(status_code=404, detail="Dish not found")
    rows = (
        db.scalars(
            select(DishReview)
            .where(DishReview.dish_id == dish_id)
            .options(joinedload(DishReview.user))
            .order_by(DishReview.created_at.desc())
        )
        .unique()
        .all()
    )
    return _summarize(rows)


@router.post("/api/dishes/{dish_id}/reviews", response_model=ReviewSummaryOut)
def upsert_dish_review(
    dish_id: int,
    payload: ReviewIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not db.get(Dish, dish_id):
        raise HTTPException(status_code=404, detail="Dish not found")

    has_ordered = db.scalar(
        select(OrderItem.id)
        .join(Order, Order.id == OrderItem.order_id)
        .where(Order.user_id == user.id, OrderItem.dish_id == dish_id)
        .limit(1)
    )
    if not has_ordered:
        raise HTTPException(
            status_code=403,
            detail="You can only rate dishes you have ordered.",
        )

    existing = db.scalar(
        select(DishReview).where(
            DishReview.dish_id == dish_id,
            DishReview.user_id == user.id,
        )
    )
    if existing:
        existing.rating = payload.rating
        existing.comment = payload.comment.strip()
    else:
        db.add(
            DishReview(
                dish_id=dish_id,
                user_id=user.id,
                rating=payload.rating,
                comment=payload.comment.strip(),
            )
        )
    db.commit()
    return get_dish_reviews(dish_id, db)
