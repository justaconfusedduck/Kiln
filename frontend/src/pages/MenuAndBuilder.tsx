import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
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

  const filteredDishes =
    roleFilter === "all"
      ? dishes
      : dishes.filter((d) => d.role === roleFilter);

  return (
    <div className="space-y-8">
      <div className="rounded-xl border border-stone-200 bg-white overflow-hidden shadow-sm">
        {restaurant.image_url && (
          <img
            src={restaurant.image_url}
            alt={restaurant.name}
            className="h-40 w-full object-cover bg-stone-100"
          />
        )}
        <div className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            onClick={onBack}
            className="text-xs font-medium text-emerald-700 hover:underline"
          >
            ← All Restaurants
          </button>
          <h1 className="text-xl font-bold text-stone-900">{restaurant.name}</h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
            <span>
              {restaurant.area} · {restaurant.cuisine}
            </span>
            <button
              onClick={() =>
                setReviewTarget({
                  kind: "restaurant",
                  id: restaurant.id,
                  title: restaurant.name,
                })
              }
              className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-amber-800 hover:bg-amber-100"
            >
              <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
              {restaurant.avg_rating !== null
                ? `${restaurant.avg_rating} (${restaurant.review_count})`
                : "Reviews"}
            </button>
          </div>
        </div>
        <button
          onClick={() => onGoBook(false)}
          className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50"
        >
          Book a Table Here
        </button>
        </div>
      </div>

      <MealBuilderForm
        onSubmit={handleSuggest}
        loading={loading}
        title={`Meal Builder — ${restaurant.name}`}
      />

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {cart.length > 0 && (
        <section className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold">
              <ShoppingBag className="h-4 w-4 text-emerald-600" />
              Plate ({cart.length} item{cart.length === 1 ? "" : "s"})
            </div>
            <div className="flex items-center gap-4 text-sm">
              <span className="text-xs text-stone-600">
                Est. {cartCalories.toFixed(0)} kcal · {cartProtein.toFixed(1)}g P
              </span>
              <span className="font-semibold">{formatRupees(cartTotal)}</span>
              <button
                onClick={handlePlaceOrderClick}
                className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
              >
                Place Order
              </button>
            </div>
          </div>
          <ul className="divide-y divide-stone-100 text-xs">
              {cart.map((c, idx) => (
                <li
                  key={idx}
                  className="flex items-center justify-between py-1.5"
                >
                  <span>
                    <strong>{c.dish_name}</strong> ({c.portion})
                    {c.removed_ingredients.length > 0 &&
                      ` · no ${c.removed_ingredients.join(", ")}`}
                  </span>
                  <span className="flex items-center gap-3">
                    <span>{formatRupees(c.unit_price_paise)}</span>
                    <button
                      onClick={() => onRemoveCart(idx)}
                      className="text-stone-400 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
        </section>
      )}

      {result && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h3 className="text-lg font-semibold">Suggested Meals</h3>
            <span className="text-xs text-stone-500">{result.note}</span>
          </div>

          {result.suggestions.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {result.suggestions.map((s, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-emerald-200 bg-white p-4 shadow-sm space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-medium text-stone-900">
                      {s.dishes.map((d) => d.name).join(" + ")}
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                      {formatRupees(s.total_price_paise)}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-3 text-xs text-stone-600">
                    <span>Est. {s.nutrients_estimated.calories} kcal</span>
                    <span>Est. {s.nutrients_estimated.protein_g}g protein</span>
                    <span>Est. {s.nutrients_estimated.carbs_g}g carbs</span>
                    <span>Est. {s.nutrients_estimated.fat_g}g fat</span>
                    <span>Est. {s.nutrients_estimated.fiber_g}g fiber</span>
                  </div>

                  <ul className="space-y-1 pt-1">
                    {s.reasons.map((r, i) => (
                      <li
                        key={i}
                        className="flex items-center gap-1.5 text-xs text-emerald-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>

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
                    className="mt-1 rounded-lg border border-emerald-600 px-3 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                  >
                    Add Meal to Plate
                  </button>
                </div>
              ))}
            </div>
          ) : result.closest_option ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2">
              <div className="flex items-center gap-2 font-medium text-amber-900">
                <AlertTriangle className="h-4 w-4" />
                No meal fits all constraints. Closest safe option:
              </div>
              <div className="text-sm font-semibold text-stone-900">
                {result.closest_option.dishes.map((d) => d.name).join(" + ")} —{" "}
                {formatRupees(result.closest_option.total_price_paise)}
              </div>
              <div className="text-xs text-stone-700">
                Est. {result.closest_option.nutrients_estimated.calories} kcal ·{" "}
                {result.closest_option.nutrients_estimated.protein_g}g protein
              </div>
              <ul className="list-disc pl-5 text-xs text-amber-900">
                {result.closest_option.missed.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
              No dishes satisfy your dietary and verified allergen rules.
            </div>
          )}
        </section>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">
              Canteen Menu ({filteredDishes.length})
            </h2>
            <p className="text-xs text-stone-500">
              All nutrient values are recipe-derived estimates. Allergens are
              restaurant-verified.
            </p>
          </div>
          <div className="flex gap-1.5">
            {["all", "main", "side", "drink"].map((r) => (
              <button
                key={r}
                onClick={() => setRoleFilter(r)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize ${
                  roleFilter === r
                    ? "bg-stone-900 text-white"
                    : "bg-white border border-stone-200 text-stone-700"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredDishes.map((d) => (
            <div
              key={d.id}
              className="rounded-xl border border-stone-200 bg-white overflow-hidden shadow-sm flex flex-col justify-between"
            >
              {d.image_url && (
                <img
                  src={d.image_url}
                  alt={d.name}
                  loading="lazy"
                  className="h-36 w-full object-cover bg-stone-100"
                />
              )}
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-stone-900">{d.name}</h3>
                  <span className="font-semibold text-emerald-700 text-sm shrink-0">
                    {formatRupees(d.base_price_paise)}
                  </span>
                </div>
                <p className="text-xs text-stone-500">
                  {d.portion_label} · {d.role}
                </p>
                <p className="text-xs text-stone-600">{d.description}</p>
              </div>

              <div className="space-y-2 border-t border-stone-100 pt-2">
                <div className="grid grid-cols-3 gap-1 text-[11px] text-stone-700">
                  <span>Est. {d.nutrients_estimated.calories} kcal</span>
                  <span>Est. {d.nutrients_estimated.protein_g}g P</span>
                  <span>Est. {d.nutrients_estimated.fiber_g}g Fib</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {d.is_veg && (
                    <span className="rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-medium text-green-800">
                      Veg
                    </span>
                  )}
                  {d.is_vegan && (
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800">
                      Vegan
                    </span>
                  )}
                  {d.is_jain && (
                    <span className="rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-medium text-teal-800">
                      Jain
                    </span>
                  )}
                  {d.is_gluten_free && (
                    <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-medium text-sky-800">
                      GF
                    </span>
                  )}
                  {!d.allergen_verified ? (
                    <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-900">
                      <ShieldAlert className="h-3 w-3" /> Allergens unverified
                    </span>
                  ) : d.verified_allergens.length > 0 ? (
                    <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] text-red-700">
                      Contains: {d.verified_allergens.join(", ")}
                    </span>
                  ) : null}
                </div>

                <div className="flex gap-2 mt-1">
                  <button
                    onClick={() => setCustomising(d)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-stone-200 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" /> Customise &amp; Add
                  </button>
                  <button
                    onClick={() =>
                      setReviewTarget({
                        kind: "dish",
                        id: d.id,
                        title: d.name,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100"
                  >
                    <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                    {d.avg_rating !== null ? d.avg_rating : "Reviews"}
                  </button>
                </div>
              </div>
              </div>
            </div>
          ))}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl space-y-4">
            <h3 className="text-lg font-semibold text-stone-900">
              Book a table to place your order
            </h3>
            <p className="text-sm text-stone-600">
              Orders at <strong>{restaurant.name}</strong> are served with a
              table reservation. Continue to the floor plan to pick your table
              with your plate ({cart.length} item{cart.length === 1 ? "" : "s"},{" "}
              {formatRupees(cartTotal)}) attached.
            </p>
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                onClick={() => setShowBookPrompt(false)}
                className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowBookPrompt(false);
                  onGoBook(true);
                }}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                Book a Table &amp; Attach Plate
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
