from dataclasses import dataclass
from typing import Iterable

NUTRIENT_KEYS = ("calories", "protein_g", "carbs_g", "fat_g", "fiber_g")


@dataclass(frozen=True)
class IngredientSpec:
    id: int
    name: str
    unit: str
    per_100: dict[str, float]
    is_veg: bool
    is_vegan: bool
    is_jain: bool
    is_gluten_free: bool
    allergens: tuple[str, ...]
    allergen_verified: bool
    default_price_delta_paise: int


@dataclass(frozen=True)
class RecipeEntry:
    ingredient: IngredientSpec
    quantity: float
    is_removable: bool


@dataclass(frozen=True)
class DishDerived:
    nutrients_estimated: dict[str, float]
    is_veg: bool
    is_vegan: bool
    is_jain: bool
    is_gluten_free: bool
    verified_allergens: list[str]
    allergen_verified: bool


def sum_nutrients(items: Iterable[dict[str, float]]) -> dict[str, float]:
    totals = {k: 0.0 for k in NUTRIENT_KEYS}
    for item in items:
        for k in NUTRIENT_KEYS:
            totals[k] += float(item.get(k, 0.0))
    return {k: round(v, 1) for k, v in totals.items()}


def scale_nutrients(nutrients: dict[str, float], factor: float) -> dict[str, float]:
    return {k: round(float(nutrients.get(k, 0.0)) * factor, 1) for k in NUTRIENT_KEYS}


def compute_dish_derived(recipe: list[RecipeEntry]) -> DishDerived:
    totals = {k: 0.0 for k in NUTRIENT_KEYS}
    is_veg = True
    is_vegan = True
    is_jain = True
    is_gluten_free = True
    allergens: set[str] = set()
    allergen_verified = len(recipe) > 0

    for entry in recipe:
        ing = entry.ingredient
        ratio = entry.quantity / 100.0
        for k in NUTRIENT_KEYS:
            totals[k] += float(ing.per_100.get(k, 0.0)) * ratio
        is_veg = is_veg and ing.is_veg
        is_vegan = is_vegan and ing.is_vegan
        is_jain = is_jain and ing.is_jain
        is_gluten_free = is_gluten_free and ing.is_gluten_free
        allergens.update(a.lower() for a in ing.allergens)
        allergen_verified = allergen_verified and ing.allergen_verified

    return DishDerived(
        nutrients_estimated={k: round(v, 1) for k, v in totals.items()},
        is_veg=is_veg,
        is_vegan=is_vegan,
        is_jain=is_jain,
        is_gluten_free=is_gluten_free,
        verified_allergens=sorted(allergens) if allergen_verified else [],
        allergen_verified=allergen_verified,
    )


def dish_to_recipe_entries(dish) -> list[RecipeEntry]:
    entries: list[RecipeEntry] = []
    for ri in dish.recipe_items:
        ing = ri.ingredient
        entries.append(
            RecipeEntry(
                ingredient=IngredientSpec(
                    id=ing.id,
                    name=ing.name,
                    unit=ing.unit,
                    per_100=ing.per_100_unit_nutrients,
                    is_veg=ing.is_veg,
                    is_vegan=ing.is_vegan,
                    is_jain=ing.is_jain,
                    is_gluten_free=ing.is_gluten_free,
                    allergens=tuple(ing.allergens or ()),
                    allergen_verified=ing.allergen_verified,
                    default_price_delta_paise=ing.default_price_delta_paise,
                ),
                quantity=float(ri.quantity),
                is_removable=ri.is_removable,
            )
        )
    return entries


@dataclass(frozen=True)
class CustomisedResult:
    dish_name: str
    portion: str
    removed_ingredients: list[str]
    unit_price_paise: int
    nutrients_estimated: dict[str, float]
    verified_allergens: list[str]
    allergen_verified: bool


def calculate_customised_dish(
    dish,
    portion: str = "full",
    removed_ingredient_ids: list[int] | None = None,
) -> CustomisedResult:
    if portion not in ("full", "half"):
        raise ValueError("portion must be 'full' or 'half'")
    if portion == "half" and not dish.allow_half_portion:
        raise ValueError("Half portion is not available for this dish")

    entries = dish_to_recipe_entries(dish)
    entry_by_ing = {e.ingredient.id: e for e in entries}
    removed_ids = set(removed_ingredient_ids or [])

    removed_names: list[str] = []
    price_delta = 0
    for ing_id in removed_ids:
        entry = entry_by_ing.get(ing_id)
        if not entry:
            raise ValueError(f"Ingredient {ing_id} is not in this dish's recipe")
        if not entry.is_removable:
            raise ValueError(f"Ingredient '{entry.ingredient.name}' cannot be removed")
        removed_names.append(entry.ingredient.name)
        price_delta += entry.ingredient.default_price_delta_paise

    active_entries = [e for e in entries if e.ingredient.id not in removed_ids]
    derived = compute_dish_derived(active_entries)

    adjusted_full_price = max(0, dish.base_price_paise - price_delta)
    if portion == "half":
        final_price = round(0.6 * adjusted_full_price)
        final_nutrients = scale_nutrients(derived.nutrients_estimated, 0.5)
    else:
        final_price = adjusted_full_price
        final_nutrients = derived.nutrients_estimated

    return CustomisedResult(
        dish_name=dish.name,
        portion=portion,
        removed_ingredients=sorted(removed_names),
        unit_price_paise=final_price,
        nutrients_estimated=final_nutrients,
        verified_allergens=derived.verified_allergens,
        allergen_verified=derived.allergen_verified,
    )

