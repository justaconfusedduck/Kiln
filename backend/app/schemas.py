from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field


class Nutrients(BaseModel):
    calories: float = 0.0
    protein_g: float = 0.0
    carbs_g: float = 0.0
    fat_g: float = 0.0
    fiber_g: float = 0.0


class FloorPlanElement(BaseModel):
    id: str = Field(min_length=1, max_length=64)
    kind: Literal["under_roof", "open_roof", "window", "door"]
    label: str = Field(min_length=1, max_length=64)
    x: int = Field(ge=0, le=800)
    y: int = Field(ge=0, le=500)
    width: int = Field(ge=8, le=800)
    height: int = Field(ge=8, le=500)


class RestaurantOut(BaseModel):
    id: int
    slug: str
    name: str
    cuisine: str
    area: str
    description: str
    image_url: str = ""
    dish_count: int = 0
    min_price_paise: int = 0
    max_price_paise: int = 0
    avg_rating: float | None = None
    review_count: int = 0
    floor_plan_elements: list[FloorPlanElement] = Field(default_factory=list)


# --- Auth ---
class AuthRegister(BaseModel):
    username: str = Field(min_length=2, max_length=80)
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=6, max_length=128)


class AuthLogin(BaseModel):
    email: str
    password: str


class PreferencesUpdate(BaseModel):
    diet: Literal["any", "veg", "vegan", "jain", "gluten_free"] | None = None
    excluded_allergens: list[str] | None = None
    budget_paise: int | None = Field(default=None, ge=0)
    min_protein_g: float | None = Field(default=None, ge=0)
    max_calories: float | None = Field(default=None, ge=0)
    min_fiber_g: float | None = Field(default=None, ge=0)
    spice_preference: Literal["mild", "medium", "spicy"] | None = None


class UserOut(BaseModel):
    id: int
    username: str
    email: str
    role: str
    restaurant_id: int | None = None
    saved_preferences: dict[str, Any]


class AuthTokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Menu / Ingredients ---
class RecipeItemOut(BaseModel):
    ingredient_id: int
    ingredient_name: str
    quantity: float
    unit: str
    is_removable: bool
    default_price_delta_paise: int


class DishOut(BaseModel):
    id: int
    restaurant_id: int
    restaurant_name: str
    name: str
    description: str
    image_url: str = ""
    role: Literal["main", "side", "drink"]
    base_price_paise: int
    portion_label: str
    allow_half_portion: bool
    spice_level: int
    is_active: bool
    nutrients_estimated: Nutrients
    is_veg: bool
    is_vegan: bool
    is_jain: bool
    is_gluten_free: bool
    verified_allergens: list[str]
    allergen_verified: bool
    avg_rating: float | None = None
    review_count: int = 0
    recipe_items: list[RecipeItemOut]


# --- Meal Builder ---
class BuilderRequest(BaseModel):
    restaurant_id: int | None = None
    diet: Literal["any", "veg", "vegan", "jain", "gluten_free"] = "any"
    excluded_allergens: list[str] = Field(default_factory=list)
    budget_paise: int = Field(gt=0)
    min_protein_g: float | None = Field(default=None, ge=0)
    max_calories: float | None = Field(default=None, ge=0)
    high_protein: bool = False
    lighter: bool = False
    spice_preference: Literal["mild", "medium", "spicy"] | None = None
    limit: int = Field(default=5, ge=1, le=20)


class MealDishSummary(BaseModel):
    id: int
    name: str
    role: str
    price_paise: int
    spice_level: int
    nutrients_estimated: Nutrients


class MealSuggestion(BaseModel):
    restaurant_id: int
    restaurant_name: str
    dishes: list[MealDishSummary]
    total_price_paise: int
    nutrients_estimated: Nutrients
    score: float
    reasons: list[str]
    verified_allergens: list[str]


class RestaurantMatchOut(BaseModel):
    restaurant: RestaurantOut
    best_meal: MealSuggestion
    matching_meals_count: int


class ClosestGapOption(BaseModel):
    restaurant_id: int
    restaurant_name: str
    dishes: list[MealDishSummary]
    total_price_paise: int
    nutrients_estimated: Nutrients
    missed: list[str]


class BuilderResponse(BaseModel):
    suggestions: list[MealSuggestion]
    recommended_restaurants: list[RestaurantMatchOut] = Field(default_factory=list)
    closest_option: ClosestGapOption | None = None
    note: str = "Nutrient values are estimates derived from recipes."


# --- Stage 2: Customisation, Orders, Admin ---
class CustomiseRequest(BaseModel):
    portion: Literal["full", "half"] = "full"
    removed_ingredient_ids: list[int] = Field(default_factory=list)


class CustomiseResponse(BaseModel):
    dish_id: int
    dish_name: str
    portion: Literal["full", "half"]
    removed_ingredients: list[str]
    unit_price_paise: int
    nutrients_estimated: Nutrients
    verified_allergens: list[str]
    allergen_verified: bool


class OrderItemCreate(BaseModel):
    dish_id: int
    quantity: int = Field(default=1, ge=1, le=20)
    portion: Literal["full", "half"] = "full"
    removed_ingredient_ids: list[int] = Field(default_factory=list)


class OrderCreate(BaseModel):
    items: list[OrderItemCreate] = Field(min_length=1)


class OrderItemOut(BaseModel):
    id: int
    dish_id: int | None
    quantity: int
    snapshot: dict[str, Any]


class OrderOut(BaseModel):
    id: int
    restaurant_id: int
    restaurant_name: str
    booking_id: int | None
    total_price_paise: int
    total_nutrients_snapshot: Nutrients
    created_at: datetime
    items: list[OrderItemOut]


class IngredientIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    unit: Literal["g", "ml", "piece"] = "g"
    per_100_unit_nutrients: Nutrients
    is_veg: bool = True
    is_vegan: bool = True
    is_jain: bool = True
    is_gluten_free: bool = True
    allergens: list[str] = Field(default_factory=list)
    allergen_verified: bool = False
    default_price_delta_paise: int = Field(default=0, ge=0)


class IngredientOut(IngredientIn):
    id: int


class RecipeItemIn(BaseModel):
    ingredient_id: int
    quantity: float = Field(gt=0)
    is_removable: bool = False


class DishIn(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    description: str = ""
    image_url: str = ""
    role: Literal["main", "side", "drink"]
    base_price_paise: int = Field(ge=0)
    portion_label: str = Field(min_length=1, max_length=80)
    allow_half_portion: bool = True
    spice_level: int = Field(default=1, ge=0, le=3)
    is_active: bool = True
    recipe_items: list[RecipeItemIn] = Field(min_length=1)


# --- Stage 3: Table Booking & Floor Plan ---
class TableStatusOut(BaseModel):
    id: int
    restaurant_id: int
    label: str
    capacity: int
    x: int
    y: int
    width: int
    height: int
    status: Literal["available", "too_small", "booked"]


class TableLayoutItem(BaseModel):
    id: int | None = None
    label: str = Field(min_length=1, max_length=32)
    capacity: int = Field(ge=1, le=20)
    x: int = Field(ge=0, le=800)
    y: int = Field(ge=0, le=500)
    width: int = Field(ge=30, le=300)
    height: int = Field(ge=30, le=300)


class TableLayoutUpdate(BaseModel):
    tables: list[TableLayoutItem]
    floor_plan_elements: list[FloorPlanElement] | None = None


class BookingCreate(BaseModel):
    table_id: int
    start_time: datetime
    duration_minutes: Literal[60, 90] = 60
    party_size: int = Field(ge=1, le=20)
    preorder_items: list[OrderItemCreate] = Field(default_factory=list)


class BookingOut(BaseModel):
    id: int
    restaurant_id: int
    restaurant_name: str
    table_id: int
    table_label: str
    party_size: int
    start_time: datetime
    end_time: datetime
    status: str
    preorder_order_id: int | None = None


# --- Stage 4: Recommendations ---
class RecommendedDishOut(BaseModel):
    dish_id: int
    restaurant_id: int
    restaurant_name: str
    name: str
    role: str
    price_paise: int
    nutrients_estimated: Nutrients
    score: float
    reason: str
    violates_hard_rules: bool


class RecommendationColumn(BaseModel):
    dishes: list[RecommendedDishOut]
    hard_rule_violations: int
    avg_goal_fit: float


class RecommendationCompareOut(BaseModel):
    rule_based: RecommendationColumn
    popular: RecommendationColumn
    recent_avg_nutrients: Nutrients
    note: str = "Nutrient values are recipe-derived estimates."


# --- Reviews (Separate for Restaurants & Dishes) ---
class ReviewIn(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str = Field(default="", max_length=1000)


class ReviewOut(BaseModel):
    id: int
    user_email: str
    rating: int
    comment: str
    created_at: datetime


class ReviewSummaryOut(BaseModel):
    avg_rating: float | None = None
    count: int = 0
    reviews: list[ReviewOut] = Field(default_factory=list)


# --- Admin Restaurant Overview ---
class AdminBookingItem(BaseModel):
    id: int
    table_label: str
    user_email: str
    party_size: int
    start_time: datetime
    end_time: datetime
    status: str


class AdminOrderItem(BaseModel):
    id: int
    user_email: str
    total_price_paise: int
    item_summary: str
    created_at: datetime


class AdminOverviewOut(BaseModel):
    restaurant: RestaurantOut
    total_dishes: int
    total_tables: int
    confirmed_bookings: int
    total_orders: int
    total_revenue_paise: int
    recent_bookings: list[AdminBookingItem]
    recent_orders: list[AdminOrderItem]
