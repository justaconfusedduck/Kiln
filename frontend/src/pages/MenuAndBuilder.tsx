import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Plus,
  Search,
  ShieldAlert,
  ShoppingBag,
  SlidersHorizontal,
  Star,
  Trash2,
} from "lucide-react";
import {
  api,
  BuilderRequest,
  BuilderResponse,
  CartItem,
  Dish,
  formatRupees,
  Restaurant,
} from "../api";
import DishCustomiserModal from "../components/DishCustomiserModal";
import MealBuilderForm from "../components/MealBuilderForm";
import ReviewsModal from "../components/ReviewsModal";

interface Props {
  restaurant: Restaurant;
  token: string | null;
  cart: CartItem[];
  onAddCart: (item: CartItem) => void;
  onRemoveCart: (index: number) => void;
  onBack: () => void;
  onGoBook: (attachPlate?: boolean) => void;
  onRequireLogin: () => void;
  onRefreshRestaurants: () => void;
}

export default function MenuAndBuilder({
  restaurant,
  token,
  cart,
  onAddCart,
  onRemoveCart,
  onBack,
  onGoBook,
  onRequireLogin,
  onRefreshRestaurants,
}: Props) {
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [dishQuery, setDishQuery] = useState("");
  const [builderOpen, setBuilderOpen] = useState(false);
  const [result, setResult] = useState<BuilderResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customising, setCustomising] = useState<Dish | null>(null);
  const [showBookPrompt, setShowBookPrompt] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<{
    kind: "restaurant" | "dish";
    id: number;
    title: string;
  } | null>(null);

  const loadDishes = () => {
    api
      .getDishes({ restaurantId: restaurant.id })
      .then(setDishes)
      .catch((err) => setError(err.message));
  };

  useEffect(() => {
    setResult(null);
    setDishQuery("");
    loadDishes();
  }, [restaurant.id]);

  const handleSuggest = async (req: BuilderRequest) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.suggestMeals({
        ...req,
        restaurant_id: restaurant.id,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to build meals");
    } finally {
      setLoading(false);
    }
  };

  const handlePlaceOrderClick = () => {
    if (!token) {
      onRequireLogin();
      return;
    }
    setShowBookPrompt(true);
  };

  const cartTotal = cart.reduce(
    (acc, c) => acc + c.unit_price_paise * c.quantity,
    0
  );
  const cartCalories = cart.reduce(
    (acc, c) => acc + c.nutrients_estimated.calories * c.quantity,
    0
  );
  const cartProtein = cart.reduce(
    (acc, c) => acc + c.nutrients_estimated.protein_g * c.quantity,
    0
  );

  const q = dishQuery.trim().toLowerCase();
  const filteredDishes = dishes.filter((d) => {
    if (roleFilter !== "all" && d.role !== roleFilter) return false;
    if (q && !d.name.toLowerCase().includes(q) && !d.description.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-12">
      {/* Restaurant Editorial Hero Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-4">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B5E57] hover:text-[#6E1D2F] cursor-pointer transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            All restaurants
          </button>

          <div className="eyebrow text-[#6E1D2F]">
            {restaurant.area} · {restaurant.cuisine}
          </div>

          <h1 className="text-4xl sm:text-5xl font-medium tracking-[-0.035em] leading-[1.02] text-[#1A1514]">
            {restaurant.name}
          </h1>

          <p className="text-[15px] text-[#6B5E57] max-w-xl leading-relaxed">
            {restaurant.description}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => onGoBook(false)}
              className="inline-flex items-center gap-2 rounded-[2px] bg-[#6E1D2F] px-5 py-2.5 text-[13px] font-medium text-[#FAF6F0] hover:bg-[#531423] cursor-pointer transition"
            >
              <span>Book a table</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              onClick={() =>
                setReviewTarget({
                  kind: "restaurant",
                  id: restaurant.id,
                  title: restaurant.name,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#E5DDD2] bg-white px-4 py-2.5 text-[13px] font-medium text-[#1A1514] hover:border-[#6E1D2F] cursor-pointer transition"
            >
              <Star className="h-3.5 w-3.5 fill-[#C5A059] text-[#C5A059]" />
              {restaurant.avg_rating !== null
                ? `${restaurant.avg_rating} (${restaurant.review_count} reviews)`
                : "Reviews"}
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="aspect-[4/3] w-full overflow-hidden bg-[#F2EBE2] clip-notch">
            {restaurant.image_url && (
              <img
                src={restaurant.image_url}
                alt={restaurant.name}
                className="h-full w-full object-cover"
              />
            )}
          </div>
        </div>
      </section>

      {/* Active Plate Summary Bar */}
      {cart.length > 0 && (
        <section className="bg-white border border-[#6E1D2F]/30 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ShoppingBag className="h-4 w-4 text-[#6E1D2F]" aria-hidden="true" />
              <span className="text-sm font-semibold text-[#1A1514]">
                Your Plate ({cart.length} item{cart.length === 1 ? "" : "s"})
              </span>
              <span className="text-xs text-[#6B5E57]">
                · Est. {cartCalories.toFixed(0)} kcal · {cartProtein.toFixed(1)}g P
              </span>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-base font-semibold text-[#1A1514]">
                {formatRupees(cartTotal)}
              </span>
              <button
                onClick={handlePlaceOrderClick}
                className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#6E1D2F] px-5 py-2 text-xs font-medium text-[#FAF6F0] hover:bg-[#531423] cursor-pointer transition"
              >
                Place Order <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
          <ul className="divide-y divide-[#E5DDD2] text-xs">
            {cart.map((c, idx) => (
              <li
                key={idx}
                className="flex items-center justify-between py-2"
              >
                <span className="text-[#1A1514]">
                  <strong>{c.dish_name}</strong> ({c.portion})
                  {c.removed_ingredients.length > 0 && (
                    <span className="text-[#6B5E57]">
                      {" "}
                      · no {c.removed_ingredients.join(", ")}
                    </span>
                  )}
                </span>
                <span className="flex items-center gap-3">
                  <span className="font-medium">
                    {formatRupees(c.unit_price_paise)}
                  </span>
                  <button
                    onClick={() => onRemoveCart(idx)}
                    aria-label={`Remove ${c.dish_name}`}
                    className="text-[#6B5E57] hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Restaurant Menu Search (by name + collapsible nutrient builder) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search
              className="h-4 w-4 text-[#6B5E57] absolute left-3.5 top-3"
              aria-hidden="true"
            />
            <input
              type="text"
              value={dishQuery}
              onChange={(e) => setDishQuery(e.target.value)}
              placeholder={`Search dishes at ${restaurant.name}...`}
              aria-label={`Search dishes at ${restaurant.name}`}
              className="w-full rounded-[2px] border border-[#E5DDD2] bg-white pl-10 pr-4 py-2.5 text-sm text-[#1A1514] placeholder:text-[#6B5E57]/70 focus:border-[#6E1D2F] focus:outline-none"
            />
          </div>
          {dishQuery && (
            <button
              type="button"
              onClick={() => setDishQuery("")}
              className="rounded-[2px] border border-[#E5DDD2] bg-white px-4 py-2.5 text-xs font-medium text-[#6B5E57] hover:border-[#1A1514] cursor-pointer"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            aria-expanded={builderOpen}
            onClick={() => setBuilderOpen((v) => !v)}
            className={`inline-flex items-center justify-center gap-2 rounded-[2px] border px-4 py-2.5 text-xs font-medium cursor-pointer transition shrink-0 ${
              builderOpen
                ? "border-[#6E1D2F] bg-[#6E1D2F] text-[#FAF6F0]"
                : "border-[#E5DDD2] bg-white text-[#1A1514] hover:border-[#6E1D2F]"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Search by nutrients</span>
            {builderOpen ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {builderOpen && (
          <div className="space-y-5">
            <MealBuilderForm
              onSubmit={handleSuggest}
              loading={loading}
              title={`Search ${restaurant.name} by nutrients.`}
            />

            {error && (
              <div className="border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
                {error}
              </div>
            )}

            {result && (
              <div className="space-y-4">
                <div className="flex items-baseline justify-between border-b border-[#E5DDD2] pb-2">
                  <h3 className="text-xl font-medium tracking-[-0.02em]">
                    Suggested meals
                  </h3>
                  <span className="text-xs text-[#6B5E57]">{result.note}</span>
                </div>

                {result.suggestions.length > 0 ? (
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    {result.suggestions.map((s, idx) => (
                      <div
                        key={idx}
                        className="bg-white border border-[#E5DDD2] p-5 space-y-3 flex flex-col justify-between"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <div className="text-[16px] font-medium text-[#1A1514]">
                              {s.dishes.map((d) => d.name).join(" + ")}
                            </div>
                            <span className="text-sm font-semibold text-[#6E1D2F] shrink-0">
                              {formatRupees(s.total_price_paise)}
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-3 text-[11px] text-[#6B5E57]">
                            <span>Est. {s.nutrients_estimated.calories} kcal</span>
                            <span>Est. {s.nutrients_estimated.protein_g}g P</span>
                            <span>Est. {s.nutrients_estimated.carbs_g}g C</span>
                            <span>Est. {s.nutrients_estimated.fat_g}g F</span>
                            <span>Est. {s.nutrients_estimated.fiber_g}g Fib</span>
                          </div>

                          <ul className="space-y-1 pt-1">
                            {s.reasons.map((r, i) => (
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

                        <button
                          onClick={() =>
                            s.dishes.forEach((d) =>
                              onAddCart({
                                restaurant_id: s.restaurant_id,
                                dish_id: d.id,
                                dish_name: d.name,
                                portion: "full",
                                removed_ingredient_ids: [],
                                removed_ingredients: [],
                                quantity: 1,
                                unit_price_paise: d.price_paise,
                                nutrients_estimated: d.nutrients_estimated,
                              })
                            )
                          }
                          className="self-start inline-flex items-center gap-1.5 rounded-[2px] border border-[#6E1D2F] px-4 py-1.5 text-xs font-medium text-[#6E1D2F] hover:bg-[#6E1D2F] hover:text-[#FAF6F0] cursor-pointer transition"
                        >
                          Add meal to plate
                        </button>
                      </div>
                    ))}
                  </div>
                ) : result.closest_option ? (
                  <div className="border border-amber-300 bg-[#FEF5E7] p-5 space-y-2">
                    <div className="flex items-center gap-2 font-medium text-[#9A5B13]">
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                      No meal fits all constraints. Closest safe option:
                    </div>
                    <div className="text-sm font-semibold text-[#1A1514]">
                      {result.closest_option.dishes.map((d) => d.name).join(" + ")}{" "}
                      — {formatRupees(result.closest_option.total_price_paise)}
                    </div>
                    <ul className="list-disc pl-5 text-xs text-[#9A5B13]">
                      {result.closest_option.missed.map((m, i) => (
                        <li key={i}>{m}</li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="border border-amber-300 bg-[#FEF5E7] p-5 text-sm text-[#9A5B13]">
                    No dishes satisfy your dietary and verified allergen rules.
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Restaurant Menu (Screenshot 2: Borderless notched editorial cards) */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5DDD2] pb-4">
          <div>
            <div className="eyebrow text-[#6B5E57] mb-1">
              Recipe-derived estimates · verified allergens
            </div>
            <h2 className="text-3xl font-medium tracking-[-0.03em] text-[#1A1514]">
              Our menu ({filteredDishes.length})
            </h2>
          </div>
          <div className="flex gap-1.5">
            {["all", "main", "side", "drink"].map((r) => (
              <button
                key={r}
                onClick={() => setRoleFilter(r)}
                className={`rounded-[2px] px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.12em] cursor-pointer transition ${
                  roleFilter === r
                    ? "bg-[#6E1D2F] text-[#FAF6F0]"
                    : "bg-white border border-[#E5DDD2] text-[#6B5E57] hover:border-[#1A1514]"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {filteredDishes.map((d) => {
            const topPill = !d.allergen_verified
              ? "UNVERIFIED ALLERGENS"
              : d.is_jain
                ? "JAIN"
                : d.is_vegan
                  ? "VEGAN"
                  : d.is_gluten_free && d.is_veg
                    ? "VEG · GF"
                    : d.is_veg
                      ? "VEG"
                      : "HIGH PROTEIN";

            return (
              <article key={d.id} className="group flex flex-col">
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F2EBE2] clip-notch">
                  {d.image_url && (
                    <img
                      src={d.image_url}
                      alt={d.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                    />
                  )}
                  <span
                    className={`absolute top-3.5 left-3.5 px-2.5 py-1 text-[9px] font-semibold tracking-[0.14em] uppercase ${
                      !d.allergen_verified
                        ? "bg-[#FEF5E7] text-[#9A5B13]"
                        : "bg-[#FAF6F0]/95 text-[#1A1514]"
                    }`}
                  >
                    {topPill}
                  </span>
                  <button
                    onClick={() => setCustomising(d)}
                    aria-label={`Customise and add ${d.name} to plate`}
                    className="absolute bottom-3.5 right-3.5 h-10 w-10 rounded-full bg-white text-[#1A1514] flex items-center justify-center shadow-sm hover:bg-[#6E1D2F] hover:text-white cursor-pointer transition"
                  >
                    <Plus className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-3.5 flex items-baseline justify-between gap-2">
                  <h3 className="text-[17px] font-medium tracking-[-0.015em] text-[#1A1514]">
                    {d.name}
                  </h3>
                  <span className="text-[14px] font-medium text-[#1A1514] shrink-0">
                    {formatRupees(d.base_price_paise)}
                  </span>
                </div>

                <p className="mt-1 text-[12px] text-[#6B5E57] leading-snug">
                  {d.description}
                </p>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B5E57]">
                  <span>
                    Est. {d.nutrients_estimated.calories} kcal ·{" "}
                    {d.nutrients_estimated.protein_g}g P ·{" "}
                    {d.nutrients_estimated.fiber_g}g Fib
                  </span>
                  <button
                    onClick={() =>
                      setReviewTarget({
                        kind: "dish",
                        id: d.id,
                        title: d.name,
                      })
                    }
                    className="inline-flex items-center gap-1 text-[#6B5E57] hover:text-[#6E1D2F] cursor-pointer"
                  >
                    <Star className="h-3 w-3 fill-[#C5A059] text-[#C5A059]" />
                    <span>{d.avg_rating !== null ? d.avg_rating : "Reviews"}</span>
                  </button>
                </div>

                {!d.allergen_verified ? (
                  <div className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-medium text-[#9A5B13]">
                    <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                    Allergens unverified — blocked under strict allergen filters
                  </div>
                ) : d.verified_allergens.length > 0 ? (
                  <div className="mt-1.5 text-[10px] text-[#6E1D2F]">
                    Verified allergens: {d.verified_allergens.join(", ")}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      </section>

      {customising && (
        <DishCustomiserModal
          dish={customising}
          onClose={() => setCustomising(null)}
          onAdd={onAddCart}
        />
      )}

      {showBookPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1514]/50 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-md bg-[#FAF6F0] border border-[#E5DDD2] p-6 shadow-xl space-y-4">
            <div className="eyebrow text-[#6E1D2F]">Reservation required</div>
            <h3 className="text-2xl font-medium tracking-[-0.025em] text-[#1A1514]">
              Book a table to place your order.
            </h3>
            <p className="text-sm text-[#6B5E57] leading-relaxed">
              Orders at <strong>{restaurant.name}</strong> are served with a
              table reservation. Continue to the floor plan with your plate (
              {cart.length} item{cart.length === 1 ? "" : "s"},{" "}
              {formatRupees(cartTotal)}) attached.
            </p>
            <div className="flex flex-wrap justify-end gap-2.5 pt-2">
              <button
                onClick={() => setShowBookPrompt(false)}
                className="rounded-[2px] border border-[#E5DDD2] bg-white px-4 py-2 text-xs font-medium text-[#6B5E57] hover:border-[#1A1514] cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowBookPrompt(false);
                  onGoBook(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#6E1D2F] px-5 py-2 text-xs font-medium text-[#FAF6F0] hover:bg-[#531423] cursor-pointer"
              >
                Book a table &amp; attach plate
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {reviewTarget && (
        <ReviewsModal
          kind={reviewTarget.kind}
          targetId={reviewTarget.id}
          title={reviewTarget.title}
          token={token}
          onClose={() => setReviewTarget(null)}
          onRequireLogin={onRequireLogin}
          onUpdated={() => {
            if (reviewTarget.kind === "restaurant") onRefreshRestaurants();
            else loadDishes();
          }}
        />
      )}
    </div>
  );
}
