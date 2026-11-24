from collections import Counter
from dataclasses import dataclass

from app.services.builder import BuilderCriteria, CandidateDish, passes_dish_hard_rules


@dataclass(frozen=True)
class ScoredPick:
    dish: CandidateDish
    score: float
    goal_fit: float
    reason: str
    violates_hard_rules: bool


def _goal_fit(
    dish: CandidateDish,
    prefs: dict,
    recent_avg: dict[str, float],
) -> tuple[float, str | None]:
    target_protein = float(prefs.get("min_protein_g") or 25.0)
    target_cal = float(prefs.get("max_calories") or 650.0)
    # Per-dish protein target is roughly 60% of a meal target
    dish_prot_target = max(8.0, target_protein * 0.6)

    recent_prot = recent_avg.get("protein_g", 0.0)
    prot_gap = max(0.0, target_protein - recent_prot) if recent_prot > 0 else target_protein * 0.5

    protein = dish.nutrients_estimated["protein_g"]
    calories = dish.nutrients_estimated["calories"]
    fiber = dish.nutrients_estimated["fiber_g"]

    prot_score = min(1.0, protein / dish_prot_target)
    cal_score = 1.0 if calories <= target_cal * 0.7 else max(0.0, 1.0 - (calories - target_cal * 0.7) / max(target_cal, 1.0))
    fiber_bonus = min(0.15, fiber / 40.0)

    # Weight protein higher when user's recent average has a protein gap
    if prot_gap > 5.0:
        fit = min(1.0, 0.7 * prot_score + 0.25 * cal_score + fiber_bonus)
    else:
        fit = min(1.0, 0.5 * prot_score + 0.4 * cal_score + fiber_bonus)

    reason = None
    if recent_prot > 0 and prot_gap > 5.0 and protein >= dish_prot_target * 0.75:
        reason = f"Boosts protein ({protein:.0f}g est.) above your recent {recent_prot:.0f}g avg"
    elif protein >= dish_prot_target:
        reason = f"Strong protein fit ({protein:.0f}g est.)"
    elif calories <= 350:
        reason = f"Lighter pick ({calories:.0f} est. kcal)"
    return round(fit, 3), reason


def build_recommendation_comparison(
    dishes: list[CandidateDish],
    prefs: dict,
    user_dish_counts: Counter[int],
    global_dish_counts: Counter[int],
    recent_avg: dict[str, float],
    top_k: int = 5,
) -> dict:
    criteria = BuilderCriteria(
        diet=str(prefs.get("diet") or "any"),
        excluded_allergens=tuple(prefs.get("excluded_allergens") or ()),
        budget_paise=int(prefs.get("budget_paise") or 100000),
    )

    max_global = max(global_dish_counts.values(), default=1)

    # 1. Rule-based: strictly filter by hard rules (diet, verified allergens, budget)
    rule_picks: list[ScoredPick] = []
    for d in dishes:
        if not passes_dish_hard_rules(d, criteria):
            continue
        if d.price_paise > criteria.budget_paise:
            continue

        # ponytail: linear repeat cap at 3 orders; swap to exponential decay if history spans months
        repeat_count = user_dish_counts.get(d.id, 0)
        repeat_affinity = min(1.0, repeat_count / 3.0)
        macro_fit, macro_reason = _goal_fit(d, prefs, recent_avg)
        pop_norm = global_dish_counts.get(d.id, 0) / max(max_global, 1)

        score = 0.40 * repeat_affinity + 0.40 * macro_fit + 0.20 * pop_norm
        reasons = []
        if repeat_count > 0:
            reasons.append(f"Ordered {repeat_count}× before")
        if macro_reason:
            reasons.append(macro_reason)
        if not reasons:
            reasons.append("Popular & fits your saved rules")

        rule_picks.append(
            ScoredPick(
                dish=d,
                score=round(score * 100, 1),
                goal_fit=macro_fit,
                reason=" · ".join(reasons),
                violates_hard_rules=False,
            )
        )

    rule_picks.sort(key=lambda p: (-p.score, p.dish.price_paise))
    top_rule = rule_picks[:top_k]

    # 2. Naive Popular baseline: top-k by raw global order count (ignores user hard rules)
    pop_picks: list[ScoredPick] = []
    for d in dishes:
        gcount = global_dish_counts.get(d.id, 0)
        violates = (not passes_dish_hard_rules(d, criteria)) or (
            d.price_paise > criteria.budget_paise
        )
        macro_fit, _ = _goal_fit(d, prefs, recent_avg)
        pop_picks.append(
            ScoredPick(
                dish=d,
                score=round((gcount / max(max_global, 1)) * 100, 1),
                goal_fit=macro_fit,
                reason=f"Ordered {gcount}× canteen-wide",
                violates_hard_rules=violates,
            )
        )
    pop_picks.sort(key=lambda p: (-global_dish_counts.get(p.dish.id, 0), p.dish.name))
    top_pop = pop_picks[:top_k]

    def _avg_fit(picks: list[ScoredPick]) -> float:
        if not picks:
            return 0.0
        # Penalize violations to 0 goal-fit when evaluating compliance-adjusted fit
        return round(
            sum(0.0 if p.violates_hard_rules else p.goal_fit for p in picks)
            / len(picks),
            3,
        )

    return {
        "rule_based": {
            "dishes": top_rule,
            "hard_rule_violations": sum(1 for p in top_rule if p.violates_hard_rules),
            "avg_goal_fit": _avg_fit(top_rule),
        },
        "popular": {
            "dishes": top_pop,
            "hard_rule_violations": sum(1 for p in top_pop if p.violates_hard_rules),
            "avg_goal_fit": _avg_fit(top_pop),
        },
    }

