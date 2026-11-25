import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { BuilderRequest } from "../api";

const ALLERGENS = ["dairy", "nuts", "soy", "gluten", "egg", "fish"];

interface Props {
  onSubmit: (req: BuilderRequest) => void;
  loading: boolean;
  title?: string;
  submitLabel?: string;
}

export default function MealBuilderForm({
  onSubmit,
  loading,
  title = "Build around your goals.",
  submitLabel = "Suggest meals",
}: Props) {
  const [diet, setDiet] = useState<BuilderRequest["diet"]>("veg");
  const [excluded, setExcluded] = useState<string[]>([]);
  const [budgetRs, setBudgetRs] = useState(200);
  const [minProtein, setMinProtein] = useState("");
  const [maxCalories, setMaxCalories] = useState("");
  const [highProtein, setHighProtein] = useState(true);
  const [lighter, setLighter] = useState(false);
  const [spice, setSpice] = useState<"" | "mild" | "medium" | "spicy">("");

  const toggleAllergen = (a: string) => {
    setExcluded((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      diet,
      excluded_allergens: excluded,
      budget_paise: Math.max(100, Math.round(budgetRs * 100)),
      min_protein_g: minProtein ? Number(minProtein) : null,
      max_calories: maxCalories ? Number(maxCalories) : null,
      high_protein: highProtein,
      lighter,
      spice_preference: spice || null,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-[#E5DDD2] p-6 sm:p-8 space-y-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#E5DDD2] pb-4">
        <div>
          <div className="eyebrow text-[#6E1D2F] mb-1">
            Hard rules first · preferences second
          </div>
          <h2 className="text-2xl sm:text-3xl font-medium tracking-[-0.025em] text-[#1A1514]">
            {title}
          </h2>
        </div>
        <span className="text-[11px] text-[#6B5E57]">
          All nutrients are recipe-derived estimates
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div>
          <label
            htmlFor="mb-diet"
            className="eyebrow block text-[#6B5E57] mb-2"
          >
            Hard rule · Diet
          </label>
          <select
            id="mb-diet"
            value={diet}
            onChange={(e) => setDiet(e.target.value as BuilderRequest["diet"])}
            className="w-full rounded-[2px] border border-[#E5DDD2] bg-[#FAF6F0]/60 px-3 py-2.5 text-sm text-[#1A1514] focus:border-[#6E1D2F] focus:outline-none"
          >
            <option value="any">Any</option>
            <option value="veg">Vegetarian</option>
            <option value="vegan">Vegan</option>
            <option value="jain">Jain (No Onion/Garlic)</option>
            <option value="gluten_free">Gluten-Free</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="mb-budget"
            className="eyebrow block text-[#6B5E57] mb-2"
          >
            Hard rule · Max Budget (₹)
          </label>
          <input
            id="mb-budget"
            type="number"
            min={20}
            step={10}
            value={budgetRs}
            onChange={(e) => setBudgetRs(Number(e.target.value))}
            className="w-full rounded-[2px] border border-[#E5DDD2] bg-[#FAF6F0]/60 px-3 py-2.5 text-sm text-[#1A1514] focus:border-[#6E1D2F] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="mb-spice"
            className="eyebrow block text-[#6B5E57] mb-2"
          >
            Preference · Spice
          </label>
          <select
            id="mb-spice"
            value={spice}
            onChange={(e) =>
              setSpice(e.target.value as "" | "mild" | "medium" | "spicy")
            }
            className="w-full rounded-[2px] border border-[#E5DDD2] bg-[#FAF6F0]/60 px-3 py-2.5 text-sm text-[#1A1514] focus:border-[#6E1D2F] focus:outline-none"
          >
            <option value="">No preference</option>
            <option value="mild">Mild</option>
            <option value="medium">Medium</option>
            <option value="spicy">Spicy</option>
          </select>
        </div>
      </div>

      <div>
        <span className="eyebrow block text-[#6B5E57] mb-2">
          Hard rule · Exclude verified allergens
        </span>
        <div className="flex flex-wrap gap-2">
          {ALLERGENS.map((a) => {
            const active = excluded.includes(a);
            return (
              <button
                key={a}
                type="button"
                aria-pressed={active}
                onClick={() => toggleAllergen(a)}
                className={`rounded-[2px] px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.1em] border cursor-pointer transition ${
                  active
                    ? "bg-[#6E1D2F] text-[#FAF6F0] border-[#6E1D2F]"
                    : "bg-[#FAF6F0] text-[#1A1514] border-[#E5DDD2] hover:border-[#6E1D2F]"
                }`}
              >
                {active ? `No ${a}` : a}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="mb-protein"
            className="eyebrow block text-[#6B5E57] mb-2"
          >
            Target min protein (g, est.)
          </label>
          <input
            id="mb-protein"
            type="number"
            min={0}
            placeholder="e.g. 30"
            value={minProtein}
            onChange={(e) => setMinProtein(e.target.value)}
            className="w-full rounded-[2px] border border-[#E5DDD2] bg-[#FAF6F0]/60 px-3 py-2.5 text-sm text-[#1A1514] focus:border-[#6E1D2F] focus:outline-none"
          />
        </div>
        <div>
          <label
            htmlFor="mb-cal"
            className="eyebrow block text-[#6B5E57] mb-2"
          >
            Target max calories (kcal, est.)
          </label>
          <input
            id="mb-cal"
            type="number"
            min={0}
            placeholder="e.g. 650"
            value={maxCalories}
            onChange={(e) => setMaxCalories(e.target.value)}
            className="w-full rounded-[2px] border border-[#E5DDD2] bg-[#FAF6F0]/60 px-3 py-2.5 text-sm text-[#1A1514] focus:border-[#6E1D2F] focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#E5DDD2]">
        <div className="flex flex-wrap gap-5 text-[13px] text-[#1A1514]">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={highProtein}
              onChange={(e) => setHighProtein(e.target.checked)}
              className="accent-[#6E1D2F]"
            />
            High protein
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={lighter}
              onChange={(e) => setLighter(e.target.checked)}
              className="accent-[#6E1D2F]"
            />
            Lighter meal
          </label>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-[2px] bg-[#6E1D2F] px-6 py-2.5 text-[13px] font-medium text-[#FAF6F0] hover:bg-[#531423] disabled:opacity-50 cursor-pointer transition"
        >
          <span>{loading ? "Finding matches..." : submitLabel}</span>
          {!loading && <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />}
        </button>
      </div>
    </form>
  );
}
