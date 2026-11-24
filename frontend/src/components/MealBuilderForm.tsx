import { useState } from "react";
import { Sparkles } from "lucide-react";
import { BuilderRequest } from "../api";

const ALLERGENS = ["dairy", "nuts", "soy", "gluten", "egg"];

interface Props {
  onSubmit: (req: BuilderRequest) => void;
  loading: boolean;
  title?: string;
  submitLabel?: string;
}

export default function MealBuilderForm({
  onSubmit,
  loading,
  title = "Meal Builder",
  submitLabel = "Suggest Meals",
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
      className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm space-y-4"
    >
      <div className="flex items-center gap-2">
        <Sparkles className="h-5 w-5 text-emerald-600" />
        <h2 className="text-lg font-semibold">{title}</h2>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-medium text-stone-600 mb-1">
            Hard Rule: Diet
          </label>
          <select
            value={diet}
            onChange={(e) => setDiet(e.target.value as BuilderRequest["diet"])}
            className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          >
            <option value="any">Any</option>
            <option value="veg">Vegetarian</option>
            <option value="vegan">Vegan</option>
            <option value="jain">Jain (No Onion/Garlic)</option>
            <option value="gluten_free">Gluten-Free</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-stone-600 mb-1">
            Hard Rule: Max Budget (₹)
          </label>
          <input
            type="number"
            min={20}
            step={10}
            value={budgetRs}
            onChange={(e) => setBudgetRs(Number(e.target.value))}
            className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-stone-600 mb-1">
            Preference: Spice
          </label>
          <select
            value={spice}
            onChange={(e) =>
              setSpice(e.target.value as "" | "mild" | "medium" | "spicy")
            }
            className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          >
            <option value="">No preference</option>
            <option value="mild">Mild</option>
            <option value="medium">Medium</option>
            <option value="spicy">Spicy</option>
          </select>
        </div>
      </div>

      <div>
        <span className="block text-xs font-medium text-stone-600 mb-1.5">
          Hard Rule: Exclude Verified Allergens
        </span>
        <div className="flex flex-wrap gap-2">
          {ALLERGENS.map((a) => {
            const active = excluded.includes(a);
            return (
              <button
                key={a}
                type="button"
                onClick={() => toggleAllergen(a)}
                className={`rounded-full px-3 py-1 text-xs font-medium border transition ${
                  active
                    ? "bg-red-600 text-white border-red-600"
                    : "bg-stone-50 text-stone-700 border-stone-300 hover:bg-stone-100"
                }`}
              >
                {active ? `No ${a}` : a}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-stone-600 mb-1">
            Target Min Protein (g, est.)
          </label>
          <input
            type="number"
            min={0}
            placeholder="e.g. 30"
            value={minProtein}
            onChange={(e) => setMinProtein(e.target.value)}
            className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-stone-600 mb-1">
            Target Max Calories (kcal, est.)
          </label>
          <input
            type="number"
            min={0}
            placeholder="e.g. 650"
            value={maxCalories}
            onChange={(e) => setMaxCalories(e.target.value)}
            className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex gap-4 text-sm">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={highProtein}
              onChange={(e) => setHighProtein(e.target.checked)}
            />
            High protein
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={lighter}
              onChange={(e) => setLighter(e.target.checked)}
            />
            Lighter meal
          </label>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading ? "Building..." : submitLabel}
        </button>
      </div>
    </form>
  );
}

