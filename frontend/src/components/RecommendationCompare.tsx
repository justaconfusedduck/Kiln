import { AlertCircle, CheckCircle2 } from "lucide-react";
import { formatRupees, RecommendationCompare as CompareData } from "../api";

interface Props {
  data: CompareData;
}

export default function RecommendationCompare({ data }: Props) {
  const columns = [
    {
      title: "Rule-Based Picks (For You)",
      subtitle: "40% repeat + 40% macro gap + 20% popularity, strict hard rules",
      col: data.rule_based,
      accent: "border-emerald-200",
    },
    {
      title: "Popular Dishes (Baseline)",
      subtitle: "Raw global order counts (ignores dietary & allergen rules)",
      col: data.popular,
      accent: "border-stone-200",
    },
  ];

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-lg font-semibold">
          Recommendations vs. Popular Baseline
        </h3>
        <span className="text-xs text-stone-500">{data.note}</span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {columns.map(({ title, subtitle, col, accent }) => (
          <div
            key={title}
            className={`rounded-xl border ${accent} bg-white p-4 shadow-sm space-y-3`}
          >
            <div>
              <h4 className="font-semibold text-stone-900">{title}</h4>
              <p className="text-xs text-stone-500">{subtitle}</p>
            </div>

            <div className="flex gap-3 text-xs">
              <span
                className={`rounded-full px-2.5 py-0.5 font-medium ${
                  col.hard_rule_violations === 0
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-red-100 text-red-800"
                }`}
              >
                {col.hard_rule_violations} hard-rule violation
                {col.hard_rule_violations === 1 ? "" : "s"}
              </span>
              <span className="rounded-full bg-stone-100 px-2.5 py-0.5 font-medium text-stone-700">
                Goal-fit: {(col.avg_goal_fit * 100).toFixed(0)}%
              </span>
            </div>

            <ul className="divide-y divide-stone-100">
              {col.dishes.map((d) => (
                <li key={d.dish_id} className="py-2.5 space-y-1">
                  <div className="flex items-start justify-between gap-2 text-sm">
                    <span className="font-medium text-stone-900 flex items-center gap-1.5">
                      {d.violates_hard_rules ? (
                        <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      )}
                      {d.name}
                    </span>
                    <span className="text-xs font-semibold text-stone-700 shrink-0">
                      {formatRupees(d.price_paise)}
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-600">
                    <span className="font-medium text-stone-700">
                      {d.restaurant_name}
                    </span>{" "}
                    · Est. {d.nutrients_estimated.calories} kcal ·{" "}
                    {d.nutrients_estimated.protein_g}g P ·{" "}
                    {d.nutrients_estimated.fiber_g}g Fib
                  </div>
                  <div
                    className={`text-xs ${
                      d.violates_hard_rules
                        ? "text-red-700 font-medium"
                        : "text-emerald-800"
                    }`}
                  >
                    {d.violates_hard_rules
                      ? "Violates your saved diet/allergen/budget rule · "
                      : ""}
                    {d.reason}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

