import { useEffect, useState } from "react";
import { History, Save, Star } from "lucide-react";
import {
  api,
  formatRupees,
  Order,
  RecommendationCompare as CompareData,
  User,
} from "../api";
import RecommendationCompare from "../components/RecommendationCompare";
import ReviewsModal from "../components/ReviewsModal";

const ALLERGENS = ["dairy", "nuts", "soy", "gluten", "egg"];

interface Props {
  token: string | null;
  user: User | null;
  onUserUpdate: (u: User) => void;
  onRequireLogin: () => void;
  onRefreshRestaurants: () => void;
}

export default function OrderHistory({
  token,
  user,
  onUserUpdate,
  onRequireLogin,
  onRefreshRestaurants,
}: Props) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [compare, setCompare] = useState<CompareData | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<{
    kind: "restaurant" | "dish";
    id: number;
    title: string;
  } | null>(null);

  const prefs = (user?.saved_preferences || {}) as Record<string, unknown>;
  const [diet, setDiet] = useState<string>((prefs.diet as string) || "any");
  const [excluded, setExcluded] = useState<string[]>(
    (prefs.excluded_allergens as string[]) || []
  );
  const [minProtein, setMinProtein] = useState<number>(
    Number(prefs.min_protein_g || 25)
  );
  const [budgetRs, setBudgetRs] = useState<number>(
    Math.round(Number(prefs.budget_paise || 20000) / 100)
  );

  const loadAll = async () => {
    if (!token) return;
    const [o, c] = await Promise.all([
      api.getOrders(token),
      api.compareRecommendations(token),
    ]);
    setOrders(o);
    setCompare(c);
  };

  useEffect(() => {
    if (!token) {
      onRequireLogin();
      return;
    }
    loadAll().catch((e) => setMsg(e.message));
  }, [token]);

  useEffect(() => {
    const p = (user?.saved_preferences || {}) as Record<string, unknown>;
    setDiet((p.diet as string) || "any");
    setExcluded((p.excluded_allergens as string[]) || []);
    setMinProtein(Number(p.min_protein_g || 25));
    setBudgetRs(Math.round(Number(p.budget_paise || 20000) / 100));
  }, [user]);

  if (!token || !user) {
    return null;
  }

  const savePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const updated = await api.updatePreferences(token, {
      diet,
      excluded_allergens: excluded,
      min_protein_g: Number(minProtein),
      budget_paise: Math.round(budgetRs * 100),
    });
    onUserUpdate(updated);
    setMsg("Preferences saved. Recommendations updated.");
    await loadAll();
  };

  const recent7 = orders.slice(0, 7);
  const avgSpend = recent7.length
    ? Math.round(
        recent7.reduce((s, o) => s + o.total_price_paise, 0) / recent7.length
      )
    : 0;

  return (
    <div className="space-y-8">
      <form
        onSubmit={savePrefs}
        className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm">
            Saved Dietary & Goal Profile
          </h3>
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
          >
            <Save className="h-3.5 w-3.5" /> Save Profile
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          <label className="space-y-1">
            <span className="text-stone-600">Diet</span>
            <select
              value={diet}
              onChange={(e) => setDiet(e.target.value)}
              className="w-full rounded border px-2.5 py-1.5 text-sm"
            >
              <option value="any">Any</option>
              <option value="veg">Veg</option>
              <option value="vegan">Vegan</option>
              <option value="jain">Jain</option>
              <option value="gluten_free">Gluten-Free</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-stone-600">Min Protein Target (g, est.)</span>
            <input
              type="number"
              value={minProtein}
              onChange={(e) => setMinProtein(Number(e.target.value))}
              className="w-full rounded border px-2.5 py-1.5 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-stone-600">Max Dish Budget (₹)</span>
            <input
              type="number"
              value={budgetRs}
              onChange={(e) => setBudgetRs(Number(e.target.value))}
              className="w-full rounded border px-2.5 py-1.5 text-sm"
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {ALLERGENS.map((a) => {
            const active = excluded.includes(a);
            return (
              <button
                key={a}
                type="button"
                onClick={() =>
                  setExcluded((prev) =>
                    prev.includes(a)
                      ? prev.filter((x) => x !== a)
                      : [...prev, a]
                  )
                }
                className={`rounded-full px-2.5 py-0.5 border ${
                  active
                    ? "bg-red-600 text-white border-red-600"
                    : "bg-stone-50 text-stone-700 border-stone-300"
                }`}
              >
                {active ? `No ${a}` : a}
              </button>
            );
          })}
        </div>
        {msg && <p className="text-xs text-emerald-800">{msg}</p>}
      </form>

      {compare && <RecommendationCompare data={compare} />}

      {compare && recent7.length > 0 && (
        <section className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <h3 className="font-semibold text-sm mb-2">
            Rolling Last {recent7.length}-Order Averages (Est.)
          </h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 text-xs">
            <div className="rounded-lg bg-stone-50 p-2.5">
              <div className="text-stone-500">Avg Spend</div>
              <div className="text-base font-semibold">
                {formatRupees(avgSpend)}
              </div>
            </div>
            <div className="rounded-lg bg-stone-50 p-2.5">
              <div className="text-stone-500">Est. Calories</div>
              <div className="text-base font-semibold">
                {compare.recent_avg_nutrients.calories} kcal
              </div>
            </div>
            <div className="rounded-lg bg-stone-50 p-2.5">
              <div className="text-stone-500">Est. Protein</div>
              <div className="text-base font-semibold">
                {compare.recent_avg_nutrients.protein_g} g
              </div>
            </div>
            <div className="rounded-lg bg-stone-50 p-2.5">
              <div className="text-stone-500">Est. Carbs</div>
              <div className="text-base font-semibold">
                {compare.recent_avg_nutrients.carbs_g} g
              </div>
            </div>
            <div className="rounded-lg bg-stone-50 p-2.5">
              <div className="text-stone-500">Est. Fiber</div>
              <div className="text-base font-semibold">
                {compare.recent_avg_nutrients.fiber_g} g
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold">
          <History className="h-5 w-5 text-emerald-600" /> Order History (
          {orders.length})
        </h3>
        <div className="space-y-3">
          {orders.map((o) => (
            <div
              key={o.id}
              className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-semibold">
                  Order #{o.id} · {o.restaurant_name}
                  {o.booking_id ? ` (Booking #${o.booking_id} pre-order)` : ""}
                </span>
                <div className="flex items-center gap-3 text-xs text-stone-500">
                  <button
                    onClick={() =>
                      setReviewTarget({
                        kind: "restaurant",
                        id: o.restaurant_id,
                        title: o.restaurant_name,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-medium text-amber-800 hover:bg-amber-100"
                  >
                    <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                    Rate Restaurant
                  </button>
                  <span>
                    {new Date(o.created_at).toLocaleString()} ·{" "}
                    <strong className="text-stone-900">
                      {formatRupees(o.total_price_paise)}
                    </strong>
                  </span>
                </div>
              </div>
              <div className="text-xs text-stone-600">
                Total Est. {o.total_nutrients_snapshot.calories} kcal ·{" "}
                {o.total_nutrients_snapshot.protein_g}g P ·{" "}
                {o.total_nutrients_snapshot.carbs_g}g C ·{" "}
                {o.total_nutrients_snapshot.fat_g}g F ·{" "}
                {o.total_nutrients_snapshot.fiber_g}g Fib
              </div>
              <ul className="divide-y divide-stone-100 text-xs">
                {o.items.map((it) => (
                  <li
                    key={it.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-1.5"
                  >
                    <span>
                      {it.quantity}× <strong>{it.snapshot.dish_name}</strong> (
                      {it.snapshot.portion})
                      {it.snapshot.removed_ingredients.length > 0 &&
                        ` · no ${it.snapshot.removed_ingredients.join(", ")}`}
                    </span>
                    <span className="flex items-center gap-3">
                      {it.dish_id !== null && (
                        <button
                          onClick={() =>
                            setReviewTarget({
                              kind: "dish",
                              id: it.dish_id!,
                              title: it.snapshot.dish_name,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 hover:bg-amber-100"
                        >
                          <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                          Rate Dish
                        </button>
                      )}
                      <span>{formatRupees(it.snapshot.unit_price_paise)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {reviewTarget && (
        <ReviewsModal
          kind={reviewTarget.kind}
          targetId={reviewTarget.id}
          title={reviewTarget.title}
          token={token}
          canSubmit={true}
          onClose={() => setReviewTarget(null)}
          onRequireLogin={onRequireLogin}
          onUpdated={() => {
            if (reviewTarget.kind === "restaurant") onRefreshRestaurants();
          }}
        />
      )}
    </div>
  );
}

