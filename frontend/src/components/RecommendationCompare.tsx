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
    <section className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E5DDD2] pb-3">
        <div>
          <div className="eyebrow text-[#6E1D2F] mb-1">
            Personalised vs baseline
          </div>
          <h3 className="text-2xl font-medium tracking-[-0.025em] text-[#1A1514]">
            Recommendations vs. popular dishes.
          </h3>
        </div>
        <span className="text-xs text-[#6B5E57]">{data.note}</span>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {columns.map(({ title, subtitle, col }, idx) => (
          <div
            key={title}
            className={`bg-white border ${
              idx === 0 ? "border-[#6E1D2F]/40" : "border-[#E5DDD2]"
            } p-5 space-y-4`}
          >
            <div>
              <h4 className="text-base font-medium tracking-[-0.015em] text-[#1A1514]">
                {title}
              </h4>
              <p className="text-xs text-[#6B5E57]">{subtitle}</p>
            </div>

            <div className="flex gap-2 text-[11px]">
              <span
                className={`px-2.5 py-1 font-medium uppercase tracking-[0.08em] ${
                  col.hard_rule_violations === 0
                    ? "bg-[#ECF4EF] text-[#2E6B4E]"
                    : "bg-red-50 text-red-800"
                }`}
              >
                {col.hard_rule_violations} hard-rule violation
                {col.hard_rule_violations === 1 ? "" : "s"}
              </span>
              <span className="bg-[#FAF6F0] border border-[#E5DDD2] px-2.5 py-1 font-medium text-[#1A1514]">
                Goal-fit: {(col.avg_goal_fit * 100).toFixed(0)}%
              </span>
            </div>

            <ul className="divide-y divide-[#E5DDD2]">
              {col.dishes.map((d) => (
                <li key={d.dish_id} className="py-3 space-y-1">
                  <div className="flex items-start justify-between gap-2 text-sm">
                    <span className="font-medium text-[#1A1514] flex items-center gap-1.5">
                      {d.violates_hard_rules ? (
                        <AlertCircle className="h-4 w-4 text-red-700 shrink-0" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 text-[#2E6B4E] shrink-0" />
                      )}
                      {d.name}
                    </span>
                    <span className="text-xs font-medium text-[#1A1514] shrink-0">
                      {formatRupees(d.price_paise)}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#6B5E57]">
                    <span className="font-medium text-[#1A1514]">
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
                        : "text-[#2E6B4E]"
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

