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
    <div className="space-y-12">
      <div>
        <div className="eyebrow text-[#6E1D2F] mb-1.5">
          Your dining ledger · verified ratings
        </div>
        <h1 className="text-4xl font-medium tracking-[-0.03em] text-[#1A1514]">
          History &amp; picks.
        </h1>
      </div>

      <form
        onSubmit={savePrefs}
        className="bg-white border border-[#E5DDD2] p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DDD2] pb-3">
          <h3 className="text-lg font-medium tracking-[-0.02em]">
            Saved dietary &amp; goal profile
          </h3>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#6E1D2F] px-4 py-2 text-xs font-medium text-[#FAF6F0] hover:bg-[#531423] cursor-pointer transition"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" /> Save profile
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-xs">
          <label className="space-y-1.5">
            <span className="eyebrow block text-[#6B5E57]">Diet</span>
            <select
              value={diet}
              onChange={(e) => setDiet(e.target.value)}
              className="w-full rounded-[2px] border border-[#E5DDD2] bg-[#FAF6F0]/60 px-3 py-2 text-sm focus:border-[#6E1D2F] focus:outline-none"
            >
              <option value="any">Any</option>
              <option value="veg">Veg</option>
              <option value="vegan">Vegan</option>
              <option value="jain">Jain</option>
              <option value="gluten_free">Gluten-Free</option>
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="eyebrow block text-[#6B5E57]">
              Min protein target (g, est.)
            </span>
            <input
              type="number"
              value={minProtein}
              onChange={(e) => setMinProtein(Number(e.target.value))}
              className="w-full rounded-[2px] border border-[#E5DDD2] bg-[#FAF6F0]/60 px-3 py-2 text-sm focus:border-[#6E1D2F] focus:outline-none"
            />
          </label>
          <label className="space-y-1.5">
            <span className="eyebrow block text-[#6B5E57]">
              Max dish budget (₹)
            </span>
            <input
              type="number"
              value={budgetRs}
              onChange={(e) => setBudgetRs(Number(e.target.value))}
              className="w-full rounded-[2px] border border-[#E5DDD2] bg-[#FAF6F0]/60 px-3 py-2 text-sm focus:border-[#6E1D2F] focus:outline-none"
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
                aria-pressed={active}
                onClick={() =>
                  setExcluded((prev) =>
                    prev.includes(a)
                      ? prev.filter((x) => x !== a)
                      : [...prev, a]
                  )
                }
                className={`rounded-[2px] px-3 py-1 text-[11px] font-medium uppercase tracking-[0.1em] border cursor-pointer transition ${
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
        {msg && <p className="text-xs text-[#2E6B4E]">{msg}</p>}
      </form>

      {compare && <RecommendationCompare data={compare} />}

      {compare && recent7.length > 0 && (
        <section className="bg-white border border-[#E5DDD2] p-6 space-y-4">
          <div className="eyebrow text-[#6B5E57]">
            Rolling last {recent7.length}-order averages (est.)
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            {[
              ["Avg Spend", formatRupees(avgSpend)],
              ["Est. Calories", `${compare.recent_avg_nutrients.calories} kcal`],
              ["Est. Protein", `${compare.recent_avg_nutrients.protein_g} g`],
              ["Est. Carbs", `${compare.recent_avg_nutrients.carbs_g} g`],
              ["Est. Fiber", `${compare.recent_avg_nutrients.fiber_g} g`],
            ].map(([label, val]) => (
              <div
                key={label}
                className="bg-[#FAF6F0] border border-[#E5DDD2] p-3.5"
              >
                <div className="text-[11px] text-[#6B5E57]">{label}</div>
                <div className="text-lg font-medium tracking-[-0.02em] text-[#1A1514] mt-0.5">
                  {val}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-b border-[#E5DDD2] pb-3">
          <History className="h-4 w-4 text-[#6E1D2F]" aria-hidden="true" />
          <h3 className="text-2xl font-medium tracking-[-0.025em]">
            Order history ({orders.length})
          </h3>
        </div>
        <div className="space-y-4">
          {orders.map((o) => (
            <div
              key={o.id}
              className="bg-white border border-[#E5DDD2] p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-medium text-[#1A1514]">
                  Order #{o.id} · {o.restaurant_name}
                  {o.booking_id ? ` (Booking #${o.booking_id} pre-order)` : ""}
                </span>
                <div className="flex items-center gap-3 text-xs text-[#6B5E57]">
                  <button
                    onClick={() =>
                      setReviewTarget({
                        kind: "restaurant",
                        id: o.restaurant_id,
                        title: o.restaurant_name,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-[2px] border border-[#E5DDD2] bg-[#FAF6F0] px-2.5 py-1 font-medium text-[#1A1514] hover:border-[#6E1D2F] cursor-pointer"
                  >
                    <Star className="h-3 w-3 fill-[#C5A059] text-[#C5A059]" />
                    Rate restaurant
                  </button>
                  <span>
                    {new Date(o.created_at).toLocaleString()} ·{" "}
                    <strong className="text-[#1A1514]">
                      {formatRupees(o.total_price_paise)}
                    </strong>
                  </span>
                </div>
              </div>
              <div className="text-xs text-[#6B5E57]">
                Total Est. {o.total_nutrients_snapshot.calories} kcal ·{" "}
                {o.total_nutrients_snapshot.protein_g}g P ·{" "}
                {o.total_nutrients_snapshot.carbs_g}g C ·{" "}
                {o.total_nutrients_snapshot.fat_g}g F ·{" "}
                {o.total_nutrients_snapshot.fiber_g}g Fib
              </div>
              <ul className="divide-y divide-[#E5DDD2] text-xs">
                {o.items.map((it) => (
                  <li
                    key={it.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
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
                          className="inline-flex items-center gap-1 rounded-[2px] border border-[#E5DDD2] bg-[#FAF6F0] px-2 py-0.5 text-[11px] font-medium text-[#1A1514] hover:border-[#6E1D2F] cursor-pointer"
                        >
                          <Star className="h-3 w-3 fill-[#C5A059] text-[#C5A059]" />
                          Rate dish
                        </button>
                      )}
                      <span className="font-medium">
                        {formatRupees(it.snapshot.unit_price_paise)}
                      </span>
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

