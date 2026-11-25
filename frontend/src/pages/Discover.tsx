import { useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MapPin,
  Search,
  SlidersHorizontal,
  Star,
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

function GoldSparkle({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z"
        stroke="#C5A059"
        strokeWidth="1.4"
        fill="#C5A059"
        fillOpacity="0.18"
      />
    </svg>
  );
}

export default function Discover({ restaurants, onPickRestaurant }: Props) {
  const [query, setQuery] = useState("");
  const [dishResults, setDishResults] = useState<Dish[] | null>(null);
  const [searching, setSearching] = useState(false);

  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderResult, setBuilderResult] = useState<BuilderResponse | null>(
    null
  );
  const [building, setBuilding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const builderSectionRef = useRef<HTMLDivElement | null>(null);

  const toggleNutrientSearch = () => {
    setBuilderOpen((prev) => {
      const next = !prev;
      if (next) {
        setTimeout(() => {
          builderSectionRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }, 40);
      }
      return next;
    });
  };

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
    <div className="space-y-14 sm:space-y-16">
      {/* Editorial Hero */}
      <section className="relative py-8 sm:py-12 text-center">
        <div className="hidden lg:flex items-center gap-3 absolute left-2 top-16 -rotate-6 text-left">
          <GoldSparkle className="h-6 w-6" />
          <div className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[#6E1D2F]/80 leading-relaxed">
            A little warmth.
            <br />A little precision.
          </div>
        </div>
        <div className="hidden lg:flex flex-col items-center gap-2.5 absolute right-4 top-14 text-center">
          <div className="text-[9px] font-semibold tracking-[0.16em] uppercase text-[#6B5E57]">
            Measured daily
          </div>
          <GoldSparkle className="h-6 w-6" />
          <div className="text-[9px] font-semibold tracking-[0.16em] uppercase text-[#6B5E57]">
            Verified allergens
          </div>
        </div>

        <div className="eyebrow text-[#6E1D2F] mb-4">
          New goals. New reasons to dine well.
        </div>

        <h1 className="text-5xl sm:text-7xl font-medium tracking-[-0.04em] leading-[0.98] text-[#1A1514]">
          Meals built for
          <br />
          <span className="text-[#6E1D2F]">your goals.</span>
        </h1>

        <p className="mx-auto mt-6 max-w-lg text-[15px] leading-relaxed text-[#6B5E57]">
          Search dishes across local kitchens, filter strictly by diet,
          verified allergens &amp; budget, then reserve your exact table.
        </p>

        {/* Clean Integrated Search Bar */}
        <form
          onSubmit={handleDishSearch}
          className="mx-auto mt-8 max-w-xl flex flex-col sm:flex-row gap-2"
        >
          <div className="relative flex-1">
            <Search
              className="h-4 w-4 text-[#6B5E57] absolute left-3.5 top-3.5"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search dishes (e.g. Paneer, Idli, Soya, Quinoa)..."
              aria-label="Search dishes across restaurants"
              className="w-full rounded-[2px] border border-[#E5DDD2] bg-white pl-10 pr-4 py-3 text-sm text-[#1A1514] placeholder:text-[#6B5E57]/70 focus:border-[#6E1D2F] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="inline-flex items-center justify-center gap-2 rounded-[2px] bg-[#6E1D2F] px-6 py-3 text-[13px] font-medium text-[#FAF6F0] hover:bg-[#531423] disabled:opacity-50 cursor-pointer transition shrink-0"
          >
            <span>{searching ? "Searching..." : "Search dishes"}</span>
            {!searching && (
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </form>

        {/* Collapsible Search by Nutrients Toggle — right beneath search bar */}
        <div
          ref={builderSectionRef}
          className="mx-auto mt-5 max-w-3xl text-left scroll-mt-24"
        >
          <div className="flex justify-center">
            <button
              type="button"
              aria-expanded={builderOpen}
              onClick={toggleNutrientSearch}
              className="inline-flex items-center gap-2 text-[13px] font-medium text-[#1A1514] border-b border-[#1A1514]/40 pb-1 hover:text-[#6E1D2F] hover:border-[#6E1D2F] cursor-pointer transition"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Search by nutrients &amp; diet rules</span>
              {builderOpen ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {builderOpen && (
            <div className="mt-6 space-y-6">
              <MealBuilderForm
                onSubmit={handleSuggestRestaurants}
                loading={building}
                title="Suggest a restaurant by nutrients."
                submitLabel="Suggest restaurants"
              />

              {error && (
                <div className="border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
                  {error}
                </div>
              )}

              {builderResult && (
                <div className="space-y-5">
                  <div className="flex items-baseline justify-between border-b border-[#E5DDD2] pb-2">
                    <h3 className="text-xl font-medium tracking-[-0.02em]">
                      Recommended kitchens
                    </h3>
                    <span className="text-xs text-[#6B5E57]">
                      {builderResult.note}
                    </span>
                  </div>

                  {builderResult.recommended_restaurants.length > 0 ? (
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                      {builderResult.recommended_restaurants.map((m, idx) => (
                        <article
                          key={m.restaurant.id}
                          className="bg-white border border-[#E5DDD2] overflow-hidden flex flex-col"
                        >
                          <button
                            type="button"
                            onClick={() => onPickRestaurant(m.restaurant, "menu")}
                            className="text-left group cursor-pointer"
                          >
                            {m.restaurant.image_url && (
                              <div className="relative h-40 w-full overflow-hidden bg-[#F2EBE2]">
                                <img
                                  src={m.restaurant.image_url}
                                  alt={m.restaurant.name}
                                  loading="lazy"
                                  className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                                />
                                <span className="absolute top-3 left-3 bg-[#6E1D2F] text-[#FAF6F0] px-2.5 py-1 text-[9px] font-semibold tracking-[0.14em] uppercase">
                                  #{idx + 1} Match · {m.restaurant.area}
                                </span>
                              </div>
                            )}
                            <div className="px-5 pt-4 flex items-baseline justify-between gap-2">
                              <h4 className="text-lg font-medium tracking-[-0.02em] group-hover:text-[#6E1D2F] transition">
                                {m.restaurant.name}
                              </h4>
                              <span className="text-sm font-semibold text-[#6E1D2F]">
                                {formatRupees(m.best_meal.total_price_paise)}
                              </span>
                            </div>
                          </button>

                          <div className="p-5 pt-3 flex-1 flex flex-col justify-between gap-4">
                            <div className="bg-[#FAF6F0] border border-[#E5DDD2] p-3.5 space-y-1.5">
                              <div className="text-[13px] font-medium text-[#1A1514]">
                                {m.best_meal.dishes.map((d) => d.name).join(" + ")}
                              </div>
                              <div className="flex flex-wrap gap-3 text-[11px] text-[#6B5E57]">
                                <span>
                                  Est. {m.best_meal.nutrients_estimated.calories}{" "}
                                  kcal
                                </span>
                                <span>
                                  Est. {m.best_meal.nutrients_estimated.protein_g}g
                                  P
                                </span>
                                <span>
                                  Est. {m.best_meal.nutrients_estimated.fiber_g}g
                                  Fib
                                </span>
                              </div>
                              <ul className="space-y-1 pt-1">
                                {m.best_meal.reasons.map((r, i) => (
                                  <li
                                    key={i}
                                    className="flex items-center gap-1.5 text-xs text-[#2E6B4E]"
                                  >
                                    <CheckCircle2
                                      className="h-3.5 w-3.5 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>{r}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>

                            <div className="flex gap-2.5">
                              <button
                                onClick={() =>
                                  onPickRestaurant(m.restaurant, "menu")
                                }
                                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-[2px] bg-[#6E1D2F] px-4 py-2 text-xs font-medium text-[#FAF6F0] hover:bg-[#531423] cursor-pointer transition"
                              >
                                Open menu &amp; order
                                <ArrowUpRight
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </button>
                              <button
                                onClick={() =>
                                  onPickRestaurant(m.restaurant, "booking")
                                }
                                className="rounded-[2px] border border-[#E5DDD2] px-4 py-2 text-xs font-medium text-[#1A1514] hover:border-[#1A1514] cursor-pointer transition"
                              >
                                Book table
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : builderResult.closest_option ? (
                    <div className="border border-amber-300 bg-[#FEF5E7] p-5 space-y-2">
                      <div className="flex items-center gap-2 font-medium text-[#9A5B13]">
                        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                        No restaurant fits every constraint. Closest safe option
                        at{" "}
                        <strong>
                          {builderResult.closest_option.restaurant_name}
                        </strong>
                        :
                      </div>
                      <div className="text-sm font-semibold text-[#1A1514]">
                        {builderResult.closest_option.dishes
                          .map((d) => d.name)
                          .join(" + ")}{" "}
                        —{" "}
                        {formatRupees(
                          builderResult.closest_option.total_price_paise
                        )}
                      </div>
                      <ul className="list-disc pl-5 text-xs text-[#9A5B13]">
                        {builderResult.closest_option.missed.map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="border border-amber-300 bg-[#FEF5E7] p-5 text-sm text-[#9A5B13]">
                      No restaurant has dishes matching your dietary and verified
                      allergen rules.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Search Results */}
      {dishResults && (
        <section className="space-y-6">
          <div className="flex items-end justify-between border-b border-[#E5DDD2] pb-3">
            <div>
              <div className="eyebrow text-[#6B5E57] mb-1">Search results</div>
              <h2 className="text-2xl sm:text-3xl font-medium tracking-[-0.025em]">
                {dishResults.length} dish
                {dishResults.length === 1 ? "" : "es"} for &ldquo;{query}&rdquo;
              </h2>
            </div>
            <button
              onClick={() => {
                setQuery("");
                setDishResults(null);
              }}
              className="text-xs font-medium text-[#6E1D2F] border-b border-[#6E1D2F] pb-0.5 cursor-pointer"
            >
              Clear search
            </button>
          </div>

          {dishResults.length === 0 ? (
            <p className="text-sm text-[#6B5E57]">
              No dishes matched that search. Try &ldquo;paneer&rdquo;,
              &ldquo;dal&rdquo;, or &ldquo;bowl&rdquo;.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
              {dishResults.map((d) => {
                const r = findRestro(d.restaurant_id);
                const pill = d.is_jain
                  ? "JAIN"
                  : d.is_vegan
                    ? "VEGAN"
                    : d.is_veg
                      ? "VEG"
                      : "HIGH PROTEIN";
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => r && onPickRestaurant(r, "menu")}
                    className="group flex flex-col text-left cursor-pointer"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F2EBE2] clip-notch">
                      {d.image_url && (
                        <img
                          src={d.image_url}
                          alt={d.name}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                        />
                      )}
                      <span className="absolute top-3 left-3 bg-[#FAF6F0]/95 px-2.5 py-1 text-[9px] font-semibold tracking-[0.14em] uppercase text-[#1A1514]">
                        {pill}
                      </span>
                    </div>
                    <div className="mt-3 flex items-baseline justify-between gap-2 w-full">
                      <h3 className="text-[16px] font-medium tracking-[-0.015em] text-[#1A1514] group-hover:text-[#6E1D2F] transition">
                        {d.name}
                      </h3>
                      <span className="text-[14px] font-medium text-[#1A1514] shrink-0">
                        {formatRupees(d.base_price_paise)}
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] text-[#6B5E57]">
                      {d.restaurant_name} · Est. {d.nutrients_estimated.calories}{" "}
                      kcal · {d.nutrients_estimated.protein_g}g protein
                      {d.avg_rating !== null && ` · ★ ${d.avg_rating}`}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Restaurant Grid — click image or text to open (no '+' button) */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="eyebrow text-[#6B5E57] mb-1.5">
              Local kitchens · verified recipes
            </div>
            <h2 className="text-3xl sm:text-4xl font-medium tracking-[-0.03em] text-[#1A1514]">
              Pick your table.
            </h2>
            <p className="mt-1.5 text-[13px] text-[#6B5E57]">
              Familiar Indian comfort, measured for your macros. Click any
              kitchen to explore its menu &amp; live floor plan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setBuilderOpen(true);
              setTimeout(() => {
                builderSectionRef.current?.scrollIntoView({
                  behavior: "smooth",
                  block: "start",
                });
              }, 40);
            }}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#1A1514] border-b border-[#1A1514] pb-1 hover:text-[#6E1D2F] hover:border-[#6E1D2F] cursor-pointer transition"
          >
            <span>Match by nutrients</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-x-7 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
          {restaurants.map((r) => (
            <article key={r.id} className="group flex flex-col">
              <button
                type="button"
                onClick={() => onPickRestaurant(r, "menu")}
                className="text-left cursor-pointer"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F2EBE2] clip-notch">
                  {r.image_url && (
                    <img
                      src={r.image_url}
                      alt={r.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                    />
                  )}
                  <span className="absolute top-3.5 left-3.5 bg-[#FAF6F0]/95 px-2.5 py-1 text-[9px] font-semibold tracking-[0.14em] uppercase text-[#1A1514]">
                    {r.area}
                  </span>
                  {r.avg_rating !== null && (
                    <span className="absolute bottom-3.5 left-3.5 inline-flex items-center gap-1 bg-[#1A1514]/80 text-[#FAF6F0] px-2 py-0.5 text-[11px] font-medium">
                      <Star className="h-3 w-3 fill-[#C5A059] text-[#C5A059]" />
                      {r.avg_rating}
                    </span>
                  )}
                </div>

                <div className="mt-3.5 flex items-baseline justify-between gap-2">
                  <h3 className="text-[18px] font-medium tracking-[-0.02em] text-[#1A1514] group-hover:text-[#6E1D2F] transition">
                    {r.name}
                  </h3>
                  <span className="text-[13px] font-medium text-[#1A1514] shrink-0">
                    {formatRupees(r.min_price_paise)}–
                    {formatRupees(r.max_price_paise)}
                  </span>
                </div>

                <p className="mt-1 text-[13px] text-[#6B5E57] leading-snug line-clamp-2">
                  {r.description}
                </p>
              </button>

              <div className="mt-3 flex items-center justify-between text-[12px]">
                <span className="inline-flex items-center gap-1 text-[#6B5E57]">
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  {r.dish_count} dishes · {r.cuisine.split(",")[0]}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => onPickRestaurant(r, "booking")}
                    className="font-medium text-[#6B5E57] hover:text-[#1A1514] cursor-pointer"
                  >
                    Book table
                  </button>
                  <button
                    onClick={() => onPickRestaurant(r, "menu")}
                    className="inline-flex items-center gap-0.5 font-medium text-[#6E1D2F] hover:underline cursor-pointer"
                  >
                    Menu <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
