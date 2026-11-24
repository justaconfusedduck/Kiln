from dataclasses import dataclass
from itertools import combinations

from app.services.nutrition import sum_nutrients

SPICE_RANGE = {"mild": (0, 1), "medium": (1, 2), "spicy": (2, 3)}


@dataclass(frozen=True)
class CandidateDish:
    id: int
    name: str
    role: str  # main | side | drink
    price_paise: int
    spice_level: int
    nutrients_estimated: dict[str, float]
    is_veg: bool
    is_vegan: bool
    is_jain: bool
    is_gluten_free: bool
    verified_allergens: tuple[str, ...]
    allergen_verified: bool
    restaurant_id: int = 0
    restaurant_name: str = ""


@dataclass(frozen=True)
class BuilderCriteria:
    diet: str  # any | veg | vegan | jain | gluten_free
    excluded_allergens: tuple[str, ...]
    budget_paise: int
    min_protein_g: float | None = None
    max_calories: float | None = None
    high_protein: bool = False
    lighter: bool = False
    spice_preference: str | None = None
    limit: int = 5


def passes_dish_hard_rules(dish: CandidateDish, criteria: BuilderCriteria) -> bool:
    if criteria.diet == "veg" and not dish.is_veg:
        return False
    if criteria.diet == "vegan" and not dish.is_vegan:
        return False
    if criteria.diet == "jain" and not dish.is_jain:
        return False
    if criteria.diet == "gluten_free" and not dish.is_gluten_free:
        return False

    if criteria.excluded_allergens:
        # Safety invariant: never allow unverified dishes when allergens are excluded
        if not dish.allergen_verified:
            return False
        excluded = {a.lower() for a in criteria.excluded_allergens}
        if excluded.intersection(a.lower() for a in dish.verified_allergens):
            return False
    return True


def _valid_role_combo(combo: tuple[CandidateDish, ...]) -> bool:
    roles = [d.role for d in combo]
    return len(roles) == len(set(roles))


def _score_combo(
    combo: tuple[CandidateDish, ...],
    total_price: int,
    nutrients: dict[str, float],
    criteria: BuilderCriteria,
    has_main_in_pool: bool,
) -> tuple[float, list[str]]:
    score = 0.0
    reasons: list[str] = []

    calories = nutrients["calories"]
    protein = nutrients["protein_g"]
    roles = {d.role for d in combo}

    # 1. Protein preference (up to 40 pts)
    if criteria.min_protein_g is not None:
        if protein >= criteria.min_protein_g:
            score += 40.0
            reasons.append(
                f"{protein:.0f}g est. protein (meets your {criteria.min_protein_g:.0f}g target)"
            )
        else:
            ratio = protein / max(criteria.min_protein_g, 1.0)
            score += 25.0 * ratio
    elif criteria.high_protein:
        density = (protein / max(calories, 1.0)) * 100.0
        score += min(40.0, density * 4.0)
        if protein >= 20:
            reasons.append(f"High protein ({protein:.0f}g est.)")
    else:
        score += min(20.0, protein * 0.6)

    # 2. Calorie / lighter preference (up to 30 pts)
    if criteria.max_calories is not None:
        if calories <= criteria.max_calories:
            score += 30.0
            reasons.append(
                f"{calories:.0f} est. kcal (within your {criteria.max_calories:.0f} kcal cap)"
            )
        else:
            overshoot = (calories - criteria.max_calories) / max(
                criteria.max_calories, 1.0
            )
            score += max(0.0, 20.0 * (1.0 - overshoot))
    elif criteria.lighter:
        if calories <= 500:
            score += 30.0
            reasons.append(f"Lighter meal ({calories:.0f} est. kcal)")
        else:
            score += max(0.0, 30.0 - (calories - 500) * 0.06)
    else:
        score += 15.0

    # Avoid trivially tiny 1-drink "meals" when a main is available
    if has_main_in_pool and calories < 250 and "main" not in roles:
        score -= 18.0

    # 3. Spice match (up to 15 pts)
    if criteria.spice_preference in SPICE_RANGE:
        lo, hi = SPICE_RANGE[criteria.spice_preference]
        max_spice = max(d.spice_level for d in combo)
        if lo <= max_spice <= hi:
            score += 15.0
            reasons.append(f"Matches {criteria.spice_preference} spice preference")
    else:
        score += 7.5

    # 4. Meal completeness & budget headroom (up to 15 pts)
    if "main" in roles and len(combo) >= 2:
        score += 10.0
    elif "main" in roles:
        score += 6.0

    headroom = criteria.budget_paise - total_price
    if headroom >= 0:
        score += 5.0 * (1.0 - min(headroom, criteria.budget_paise) / max(criteria.budget_paise, 1) * 0.3)
        if headroom > 0:
            reasons.append(
                f"₹{total_price / 100:.0f} total (₹{headroom / 100:.0f} under budget)"
            )
        else:
            reasons.append(f"₹{total_price / 100:.0f} total (exact budget fit)")

    # Safety/diet confirmation reason
    tags = []
    if criteria.diet != "any":
        tags.append(criteria.diet.replace("_", "-"))
    if criteria.excluded_allergens:
        tags.append("verified " + ", ".join(criteria.excluded_allergens) + "-free")
    if tags:
        reasons.append(" & ".join(tags).capitalize())

    return round(max(0.0, min(100.0, score)), 1), reasons


def suggest_meals(dishes: list[CandidateDish], criteria: BuilderCriteria) -> dict:
    # Step 1: Hard dietary & verified allergen filter (never relaxed)
    safe_dishes = [d for d in dishes if passes_dish_hard_rules(d, criteria)]
    if not safe_dishes:
        return {"suggestions": [], "closest_option": None}

    has_main = any(d.role == "main" for d in safe_dishes)

    # ponytail: O(n^3) exhaustive scan (~4.5k combos for 30 dishes); swap to MILP if active menu > 100 dishes
    all_combos: list[tuple[tuple[CandidateDish, ...], int, dict[str, float]]] = []
    for k in (1, 2, 3):
        for combo in combinations(safe_dishes, k):
            if not _valid_role_combo(combo):
                continue
            total_price = sum(d.price_paise for d in combo)
            nutrients = sum_nutrients(d.nutrients_estimated for d in combo)
            all_combos.append((combo, total_price, nutrients))

    # Step 2: Enforce budget hard rule
    in_budget = [c for c in all_combos if c[1] <= criteria.budget_paise]

    if in_budget:
        scored = []
        for combo, total_price, nutrients in in_budget:
            score, reasons = _score_combo(
                combo, total_price, nutrients, criteria, has_main
            )
            scored.append((score, total_price, combo, nutrients, reasons))
        scored.sort(key=lambda x: (-x[0], x[1]))

        suggestions = []
        for score, total_price, combo, nutrients, reasons in scored[: criteria.limit]:
            allergens = sorted(
                {a for d in combo for a in d.verified_allergens}
            )
            suggestions.append(
                {
                    "dishes": combo,
                    "total_price_paise": total_price,
                    "nutrients_estimated": nutrients,
                    "score": score,
                    "reasons": reasons,
                    "verified_allergens": allergens,
                }
            )
        return {"suggestions": suggestions, "closest_option": None}

    # Step 3: Nothing fits within budget -> return closest safe combo with explicit gap
    def gap_key(item: tuple[tuple[CandidateDish, ...], int, dict[str, float]]):
        _, total_price, nutrients = item
        budget_over = max(0, total_price - criteria.budget_paise)
        protein_short = (
            max(0.0, criteria.min_protein_g - nutrients["protein_g"])
            if criteria.min_protein_g is not None
            else 0.0
        )
        cal_over = (
            max(0.0, nutrients["calories"] - criteria.max_calories)
            if criteria.max_calories is not None
            else 0.0
        )
        return (budget_over, protein_short, cal_over)

    best_combo, best_price, best_nutrients = min(all_combos, key=gap_key)
    missed: list[str] = []
    if best_price > criteria.budget_paise:
        over = (best_price - criteria.budget_paise) / 100.0
        missed.append(f"₹{over:.0f} over your ₹{criteria.budget_paise / 100:.0f} budget")
    if (
        criteria.min_protein_g is not None
        and best_nutrients["protein_g"] < criteria.min_protein_g
    ):
        missed.append(
            f"{best_nutrients['protein_g']:.0f}g est. protein (below {criteria.min_protein_g:.0f}g target)"
        )
    if (
        criteria.max_calories is not None
        and best_nutrients["calories"] > criteria.max_calories
    ):
        missed.append(
            f"{best_nutrients['calories']:.0f} est. kcal (above {criteria.max_calories:.0f} kcal cap)"
        )

    return {
        "suggestions": [],
        "closest_option": {
            "dishes": best_combo,
            "total_price_paise": best_price,
            "nutrients_estimated": best_nutrients,
            "missed": missed,
        },
    }

