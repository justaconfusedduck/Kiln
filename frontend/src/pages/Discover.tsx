import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  MapPin,
  Search,
  Star,
  Store,
} from "lucide-react";
import {
  api,
  BuilderRequest,
  BuilderResponse,
  Dish,
  formatRupees,
  Restaurant,
} from "../api";
import MealBuilderForm from "../components/MealBuilderForm";

interface Props {
  restaurants: Restaurant[];
  onPickRestaurant: (restaurant: Restaurant, target?: "menu" | "booking") => void;
}

export default function Discover({ restaurants, onPickRestaurant }: Props) {
  const [query, setQuery] = useState("");
  const [dishResults, setDishResults] = useState<Dish[] | null>(null);
  const [searching, setSearching] = useState(false);

  const [builderResult, setBuilderResult] = useState<BuilderResponse | null>(
    null
  );
  const [building, setBuilding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDishSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      setDishResults(null);
      return;
    }
    setSearching(true);
    setError(null);
    try {
      const res = await api.getDishes({ q: query });
      setDishResults(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setSearching(false);
    }
  };

  const handleSuggestRestaurants = async (req: BuilderRequest) => {
    setBuilding(true);
    setError(null);
    try {
      const res = await api.suggestMeals({ ...req, restaurant_id: null });
      setBuilderResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suggestion failed");
    } finally {
      setBuilding(false);
    }
  };

  const findRestro = (id: number) => restaurants.find((r) => r.id === id);

  return (
    <div className="space-y-8">
      {/* 1. Dish Search across all restaurants */}
      <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm space-y-4">
        <div>
          <h1 className="text-xl font-bold text-stone-900">
            Find a Dish or Match Your Nutrition Goals
          </h1>
          <p className="text-xs text-stone-500">
            Search any dish across restaurants, get a restaurant recommended by
            nutrients &amp; diet rules, or pick a restaurant below.
          </p>
        </div>

        <form onSubmit={handleDishSearch} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-stone-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search dishes across all restaurants (e.g. Paneer, Idli, Soya, Sattu)..."
              className="w-full rounded-lg border border-stone-300 pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800 disabled:opacity-50"
          >
            {searching ? "Searching..." : "Search Dishes"}
          </button>
        </form>

        {dishResults && (
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs text-stone-500">
              <span>
                Found {dishResults.length} dish
                {dishResults.length === 1 ? "" : "es"} matching &ldquo;{query}
                &rdquo;
              </span>
              <button
                onClick={() => {
                  setQuery("");
                  setDishResults(null);
                }}
                className="underline"
              >
                Clear
              </button>
            </div>
            {dishResults.length === 0 ? (
              <p className="text-sm text-stone-500">
                No dishes matched that search.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {dishResults.map((d) => {
                  const r = findRestro(d.restaurant_id);
                  return (
                    <div
                      key={d.id}
                      className="rounded-lg border border-stone-200 overflow-hidden flex flex-col justify-between"
                    >
                      {d.image_url && (
                        <img
                          src={d.image_url}
                          alt={d.name}
                          loading="lazy"
                          className="h-28 w-full object-cover bg-stone-100"
                        />
                      )}
                      <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex justify-between gap-2 text-sm font-semibold">
                            <span>{d.name}</span>
                            <span className="text-emerald-700">
                              {formatRupees(d.base_price_paise)}
                            </span>
                          </div>
                          <div className="text-xs text-stone-500">
                            {d.restaurant_name} · Est.{" "}
                            {d.nutrients_estimated.calories} kcal ·{" "}
                            {d.nutrients_estimated.protein_g}g P
                            {d.avg_rating !== null && ` · ★ ${d.avg_rating}`}
                          </div>
                        </div>
                        {r && (
                          <button
                            onClick={() => onPickRestaurant(r, "menu")}
                            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
                          >
                            Open {r.name} <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. Nutrient & Hard-Rule Restaurant Recommender */}
      <section className="space-y-4">
        <MealBuilderForm
          onSubmit={handleSuggestRestaurants}
          loading={building}
          title="Suggest a Restaurant by Nutrients & Rules"
          submitLabel="Suggest Restaurants"
        />

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {builderResult && (
          <div className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-semibold">Recommended Restaurants</h2>
              <span className="text-xs text-stone-500">
                {builderResult.note}
              </span>
            </div>

            {builderResult.recommended_restaurants.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {builderResult.recommended_restaurants.map((m, idx) => (
                  <div
                    key={m.restaurant.id}
                    className="rounded-xl border border-emerald-200 bg-white overflow-hidden shadow-sm flex flex-col"
                  >
                    {m.restaurant.image_url && (
                      <img
                        src={m.restaurant.image_url}
                        alt={m.restaurant.name}
                        loading="lazy"
                        className="h-36 w-full object-cover bg-stone-100"
                      />
                    )}
                    <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                          #{idx + 1} Match · {m.restaurant.area}
                        </span>
                        <h3 className="text-base font-bold text-stone-900">
                          {m.restaurant.name}
                        </h3>
                        <p className="text-xs text-stone-500">
                          {m.restaurant.cuisine}
                        </p>
                      </div>
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                        {formatRupees(m.best_meal.total_price_paise)}
                      </span>
                    </div>

                    <div className="rounded-lg bg-stone-50 p-3 space-y-1.5">
                      <div className="text-xs font-semibold text-stone-800">
                        Best meal:{" "}
                        {m.best_meal.dishes.map((d) => d.name).join(" + ")}
                      </div>
                      <div className="flex flex-wrap gap-3 text-[11px] text-stone-600">
                        <span>
                          Est. {m.best_meal.nutrients_estimated.calories} kcal
                        </span>
                        <span>
                          Est. {m.best_meal.nutrients_estimated.protein_g}g P
                        </span>
                        <span>
                          Est. {m.best_meal.nutrients_estimated.fiber_g}g Fib
                        </span>
                      </div>
                      <ul className="space-y-0.5">
                        {m.best_meal.reasons.map((r, i) => (
                          <li
                            key={i}
                            className="flex items-center gap-1.5 text-xs text-emerald-800"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            <span>{r}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => onPickRestaurant(m.restaurant, "menu")}
                        className="flex-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                      >
                        Open Menu &amp; Order
                      </button>
                      <button
                        onClick={() => onPickRestaurant(m.restaurant, "booking")}
                        className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                      >
                        Book Table
                      </button>
                    </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : builderResult.closest_option ? (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2">
                <div className="flex items-center gap-2 font-medium text-amber-900">
                  <AlertTriangle className="h-4 w-4" />
                  No restaurant fits every constraint. Closest safe option at{" "}
                  <strong>{builderResult.closest_option.restaurant_name}</strong>:
                </div>
                <div className="text-sm font-semibold text-stone-900">
                  {builderResult.closest_option.dishes
                    .map((d) => d.name)
                    .join(" + ")}{" "}
                  — {formatRupees(builderResult.closest_option.total_price_paise)}
                </div>
                <ul className="list-disc pl-5 text-xs text-amber-900">
                  {builderResult.closest_option.missed.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
                No restaurant has dishes matching your dietary and verified
                allergen rules.
              </div>
            )}
          </div>
        )}
      </section>

      {/* 3. Pick a Restaurant Directly */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Store className="h-5 w-5 text-emerald-600" /> Or Pick a Restaurant
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {restaurants.map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-stone-200 bg-white overflow-hidden shadow-sm flex flex-col justify-between"
            >
              {r.image_url && (
                <img
                  src={r.image_url}
                  alt={r.name}
                  loading="lazy"
                  className="h-40 w-full object-cover bg-stone-100"
                />
              )}
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-stone-900">{r.name}</h3>
                  {r.avg_rating !== null && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-800 shrink-0">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                      {r.avg_rating} ({r.review_count})
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-stone-500">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>
                    {r.area} · {r.cuisine}
                  </span>
                </div>
                <p className="text-xs text-stone-600 pt-1">{r.description}</p>
              </div>
              <div className="space-y-2 border-t border-stone-100 pt-2">
                <div className="text-xs text-stone-500">
                  {r.dish_count} dishes · {formatRupees(r.min_price_paise)} –{" "}
                  {formatRupees(r.max_price_paise)}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => onPickRestaurant(r, "menu")}
                    className="flex-1 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-stone-800"
                  >
                    View Menu
                  </button>
                  <button
                    onClick={() => onPickRestaurant(r, "booking")}
                    className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                  >
                    Book
                  </button>
                </div>
              </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

