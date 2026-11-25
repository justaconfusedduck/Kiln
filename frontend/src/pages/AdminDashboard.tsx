import { useEffect, useState } from "react";
import { Calendar, LayoutGrid, Plus, Save, Utensils } from "lucide-react";
import {
  AdminOverview,
  api,
  Dish,
  formatRupees,
  Ingredient,
  User,
} from "../api";
import FloorPlanBooking from "./FloorPlanBooking";

interface Props {
  token: string;
  user: User;
  onRefreshRestaurants: () => void;
}

type AdminTab = "overview" | "dishes" | "ingredients" | "floorplan";

export default function AdminDashboard({
  token,
  user,
  onRefreshRestaurants,
}: Props) {
  const [tab, setTab] = useState<AdminTab>("overview");
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  // Ingredient editor state
  const [ingId, setIngId] = useState<number | undefined>();
  const [ingName, setIngName] = useState("");
  const [ingUnit, setIngUnit] = useState<"g" | "ml" | "piece">("g");
  const [ingCal, setIngCal] = useState(100);
  const [ingProt, setIngProt] = useState(5);
  const [ingCarb, setIngCarb] = useState(10);
  const [ingFat, setIngFat] = useState(2);
  const [ingFib, setIngFib] = useState(1);
  const [ingVeg, setIngVeg] = useState(true);
  const [ingVegan, setIngVegan] = useState(true);
  const [ingJain, setIngJain] = useState(true);
  const [ingGF, setIngGF] = useState(true);
  const [ingAllergens, setIngAllergens] = useState("");
  const [ingVerified, setIngVerified] = useState(true);
  const [ingDelta, setIngDelta] = useState(0);

  // Dish editor state
  const [dishId, setDishId] = useState<number | undefined>();
  const [dishName, setDishName] = useState("");
  const [dishDesc, setDishDesc] = useState("");
  const [dishImageUrl, setDishImageUrl] = useState("");
  const [dishRole, setDishRole] = useState<"main" | "side" | "drink">("main");
  const [dishPricePaise, setDishPricePaise] = useState(10000);
  const [dishPortion, setDishPortion] = useState("1 bowl (250g)");
  const [dishHalf, setDishHalf] = useState(true);
  const [dishSpice, setDishSpice] = useState(1);
  const [recipeRows, setRecipeRows] = useState<
    { ingredient_id: number; quantity: number; is_removable: boolean }[]
  >([]);

  const reload = async () => {
    const [ov, ings, dsh] = await Promise.all([
      api.adminGetOverview(token),
      api.adminGetIngredients(token),
      api.adminGetDishes(token),
    ]);
    setOverview(ov);
    setIngredients(ings);
    setDishes(dsh);
  };

  useEffect(() => {
    reload().catch((e) => setMsg(e.message));
  }, [token]);

  const loadIngredient = (i: Ingredient) => {
    setIngId(i.id);
    setIngName(i.name);
    setIngUnit(i.unit);
    setIngCal(i.per_100_unit_nutrients.calories);
    setIngProt(i.per_100_unit_nutrients.protein_g);
    setIngCarb(i.per_100_unit_nutrients.carbs_g);
    setIngFat(i.per_100_unit_nutrients.fat_g);
    setIngFib(i.per_100_unit_nutrients.fiber_g);
    setIngVeg(i.is_veg);
    setIngVegan(i.is_vegan);
    setIngJain(i.is_jain);
    setIngGF(i.is_gluten_free);
    setIngAllergens(i.allergens.join(", "));
    setIngVerified(i.allergen_verified);
    setIngDelta(i.default_price_delta_paise);
  };

  const saveIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await api.adminSaveIngredient(
        token,
        {
          name: ingName,
          unit: ingUnit,
          per_100_unit_nutrients: {
            calories: Number(ingCal),
            protein_g: Number(ingProt),
            carbs_g: Number(ingCarb),
            fat_g: Number(ingFat),
            fiber_g: Number(ingFib),
          },
          is_veg: ingVeg,
          is_vegan: ingVegan,
          is_jain: ingJain,
          is_gluten_free: ingGF,
          allergens: ingAllergens
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          allergen_verified: ingVerified,
          default_price_delta_paise: Number(ingDelta),
        },
        ingId
      );
      setMsg("Ingredient saved.");
      await reload();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Failed to save ingredient");
    }
  };

  const loadDish = (d: Dish) => {
    setDishId(d.id);
    setDishName(d.name);
    setDishDesc(d.description);
    setDishImageUrl(d.image_url || "");
    setDishRole(d.role);
    setDishPricePaise(d.base_price_paise);
    setDishPortion(d.portion_label);
    setDishHalf(d.allow_half_portion);
    setDishSpice(d.spice_level);
    setRecipeRows(
      d.recipe_items.map((ri) => ({
        ingredient_id: ri.ingredient_id,
        quantity: ri.quantity,
        is_removable: ri.is_removable,
      }))
    );
  };

  const saveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await api.adminSaveDish(
        token,
        {
          name: dishName,
          description: dishDesc,
          image_url: dishImageUrl,
          role: dishRole,
          base_price_paise: Number(dishPricePaise),
          portion_label: dishPortion,
          allow_half_portion: dishHalf,
          spice_level: Number(dishSpice),
          is_active: true,
          recipe_items: recipeRows,
        },
        dishId
      );
      setMsg("Dish saved.");
      await reload();
      onRefreshRestaurants();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Failed to save dish");
    }
  };

  const cancelBooking = async (bookingId: number) => {
    await api.cancelBooking(token, bookingId);
    await reload();
  };

  const ingMap = new Map(ingredients.map((i) => [i.id, i]));
  const liveCalc = recipeRows.reduce(
    (acc, r) => {
      const ing = ingMap.get(r.ingredient_id);
      if (!ing) return acc;
      const ratio = r.quantity / 100;
      acc.cal += ing.per_100_unit_nutrients.calories * ratio;
      acc.prot += ing.per_100_unit_nutrients.protein_g * ratio;
      acc.verified = acc.verified && ing.allergen_verified;
      ing.allergens.forEach((a) => acc.allergens.add(a));
      return acc;
    },
    {
      cal: 0,
      prot: 0,
      verified: recipeRows.length > 0,
      allergens: new Set<string>(),
    }
  );

  const restro = overview?.restaurant;

  return (
    <div className="space-y-6">
      {/* Dedicated Restaurant Admin Banner */}
      {restro && (
        <div className="bg-white border border-[#E5DDD2] overflow-hidden">
          {restro.image_url && (
            <img
              src={restro.image_url}
              alt={restro.name}
              className="h-40 w-full object-cover bg-[#F2EBE2]"
            />
          )}
          <div className="p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="eyebrow text-[#6E1D2F]">
                Restaurant admin portal
              </span>
              <h1 className="text-2xl font-medium tracking-[-0.025em] text-[#1A1514]">
                {restro.name}
              </h1>
              <p className="text-xs text-[#6B5E57]">
                {restro.area} · {restro.cuisine}
                {restro.avg_rating !== null &&
                  ` · ★ ${restro.avg_rating} (${restro.review_count} reviews)`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["overview", "Overview & Bookings"],
                  ["dishes", `Menu (${dishes.length})`],
                  ["floorplan", "Floor Plan"],
                  ["ingredients", `Ingredients (${ingredients.length})`],
                ] as [AdminTab, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setTab(key)}
                  className={`rounded-[2px] px-3.5 py-2 text-xs font-medium cursor-pointer transition ${
                    tab === key
                      ? "bg-[#6E1D2F] text-[#FAF6F0]"
                      : "bg-[#FAF6F0] border border-[#E5DDD2] text-[#1A1514] hover:border-[#6E1D2F]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          {msg}
        </div>
      )}

      {/* TAB 1: Overview, Bookings & Orders for THIS restaurant */}
      {tab === "overview" && overview && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              ["Active Dishes", overview.total_dishes],
              ["Dining Tables", overview.total_tables],
              ["Confirmed Bookings", overview.confirmed_bookings],
              ["Total Orders", overview.total_orders],
              ["Revenue", formatRupees(overview.total_revenue_paise)],
            ].map(([label, val]) => (
              <div
                key={label as string}
                className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
              >
                <div className="text-xs text-stone-500">{label}</div>
                <div className="text-xl font-bold text-stone-900 mt-0.5">
                  {val}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm space-y-3">
              <h3 className="flex items-center gap-2 font-semibold text-sm">
                <Calendar className="h-4 w-4 text-sky-600" /> Recent Table
                Bookings
              </h3>
              {overview.recent_bookings.length === 0 ? (
                <p className="text-xs text-stone-500">No bookings yet.</p>
              ) : (
                <ul className="divide-y divide-stone-100 text-xs">
                  {overview.recent_bookings.map((b) => (
                    <li
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2"
                    >
                      <div>
                        <strong>{b.table_label}</strong> · {b.user_email} ·{" "}
                        party of {b.party_size}
                        <div className="text-[11px] text-stone-500">
                          {new Date(b.start_time).toLocaleString()} →{" "}
                          {new Date(b.end_time).toLocaleTimeString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded px-2 py-0.5 font-medium ${
                            b.status === "confirmed"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-stone-100 text-stone-500"
                          }`}
                        >
                          {b.status}
                        </span>
                        {b.status === "confirmed" && (
                          <button
                            onClick={() => cancelBooking(b.id)}
                            className="rounded border border-red-200 px-2 py-0.5 text-red-600 hover:bg-red-50"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm space-y-3">
              <h3 className="flex items-center gap-2 font-semibold text-sm">
                <Utensils className="h-4 w-4 text-emerald-600" /> Recent Orders
              </h3>
              {overview.recent_orders.length === 0 ? (
                <p className="text-xs text-stone-500">No orders yet.</p>
              ) : (
                <ul className="divide-y divide-stone-100 text-xs">
                  {overview.recent_orders.map((o) => (
                    <li key={o.id} className="py-2 space-y-0.5">
                      <div className="flex justify-between font-medium">
                        <span>
                          Order #{o.id} · {o.user_email}
                        </span>
                        <span>{formatRupees(o.total_price_paise)}</span>
                      </div>
                      <div className="text-[11px] text-stone-500">
                        {o.item_summary}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: Floor Plan Editor for THIS restaurant */}
      {tab === "floorplan" && restro && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-stone-800">
            <LayoutGrid className="h-4 w-4 text-sky-600" /> Floor Plan &amp;
            Tables — {restro.name}
          </div>
          <FloorPlanBooking
            restaurant={restro}
            restaurants={[restro]}
            onSwitchRestaurant={() => {}}
            token={token}
            user={user}
            cart={[]}
            onClearCart={() => {}}
            initialAdminMode={true}
            hideRestaurantSwitcher={true}
            onRequireLogin={() => {}}
            onRefreshRestaurants={() => {
              reload();
              onRefreshRestaurants();
            }}
          />
        </div>
      )}

      {/* TAB 3: Dishes & Recipes for THIS restaurant */}
      {tab === "dishes" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-1.5 max-h-[560px] overflow-y-auto rounded-xl border border-stone-200 bg-white p-3">
            <button
              onClick={() => {
                setDishId(undefined);
                setDishName("");
                setDishDesc("");
                setDishImageUrl("");
                setRecipeRows([]);
              }}
              className="w-full rounded-lg border border-dashed border-stone-300 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              + New Dish
            </button>
            {dishes.map((d) => (
              <button
                key={d.id}
                onClick={() => loadDish(d)}
                className={`w-full text-left rounded-lg px-3 py-2 text-xs flex justify-between items-center ${
                  dishId === d.id
                    ? "bg-emerald-50 font-semibold"
                    : "hover:bg-stone-50"
                }`}
              >
                <span className="truncate">{d.name}</span>
                <span className="text-stone-500 shrink-0 ml-2">
                  {formatRupees(d.base_price_paise)}
                </span>
              </button>
            ))}
          </div>

          <form
            onSubmit={saveDish}
            className="lg:col-span-2 rounded-xl border border-stone-200 bg-white p-5 space-y-4"
          >
            <h3 className="font-semibold">
              {dishId ? `Edit Dish #${dishId}` : "Create Dish"}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                required
                placeholder="Dish name"
                value={dishName}
                onChange={(e) => setDishName(e.target.value)}
                className="rounded border px-3 py-1.5 text-sm"
              />
              <input
                required
                placeholder="Portion label"
                value={dishPortion}
                onChange={(e) => setDishPortion(e.target.value)}
                className="rounded border px-3 py-1.5 text-sm"
              />
              <select
                value={dishRole}
                onChange={(e) =>
                  setDishRole(e.target.value as "main" | "side" | "drink")
                }
                className="rounded border px-3 py-1.5 text-sm"
              >
                <option value="main">Main</option>
                <option value="side">Side</option>
                <option value="drink">Drink</option>
              </select>
              <input
                type="number"
                required
                placeholder="Base price (paise)"
                value={dishPricePaise}
                onChange={(e) => setDishPricePaise(Number(e.target.value))}
                className="rounded border px-3 py-1.5 text-sm"
              />
            </div>
            <input
              placeholder="Description"
              value={dishDesc}
              onChange={(e) => setDishDesc(e.target.value)}
              className="w-full rounded border px-3 py-1.5 text-sm"
            />
            <div className="flex items-center gap-3">
              <input
                placeholder="Dish Image URL (https://...)"
                value={dishImageUrl}
                onChange={(e) => setDishImageUrl(e.target.value)}
                className="flex-1 rounded border px-3 py-1.5 text-sm"
              />
              {dishImageUrl && (
                <img
                  src={dishImageUrl}
                  alt="Preview"
                  className="h-10 w-14 rounded object-cover border"
                />
              )}
            </div>
            <div className="flex gap-4 text-xs items-center">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={dishHalf}
                  onChange={(e) => setDishHalf(e.target.checked)}
                />
                Allow half portion
              </label>
              <label className="flex items-center gap-1.5">
                Spice (0–3):
                <input
                  type="number"
                  min={0}
                  max={3}
                  value={dishSpice}
                  onChange={(e) => setDishSpice(Number(e.target.value))}
                  className="w-14 rounded border px-2 py-0.5"
                />
              </label>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-stone-600">
                  Recipe Ingredients
                </span>
                <button
                  type="button"
                  onClick={() =>
                    ingredients[0] &&
                    setRecipeRows((r) => [
                      ...r,
                      {
                        ingredient_id: ingredients[0].id,
                        quantity: 50,
                        is_removable: false,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs text-emerald-700"
                >
                  <Plus className="h-3.5 w-3.5" /> Add row
                </button>
              </div>
              {recipeRows.map((row, idx) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-center gap-2 text-xs"
                >
                  <select
                    value={row.ingredient_id}
                    onChange={(e) =>
                      setRecipeRows((rs) =>
                        rs.map((x, i) =>
                          i === idx
                            ? { ...x, ingredient_id: Number(e.target.value) }
                            : x
                        )
                      )
                    }
                    className="flex-1 rounded border px-2 py-1"
                  >
                    {ingredients.map((ing) => (
                      <option key={ing.id} value={ing.id}>
                        {ing.name} ({ing.unit})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={row.quantity}
                    onChange={(e) =>
                      setRecipeRows((rs) =>
                        rs.map((x, i) =>
                          i === idx
                            ? { ...x, quantity: Number(e.target.value) }
                            : x
                        )
                      )
                    }
                    className="w-20 rounded border px-2 py-1"
                  />
                  <label className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={row.is_removable}
                      onChange={(e) =>
                        setRecipeRows((rs) =>
                          rs.map((x, i) =>
                            i === idx
                              ? { ...x, is_removable: e.target.checked }
                              : x
                          )
                        )
                      }
                    />
                    Removable
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setRecipeRows((rs) => rs.filter((_, i) => i !== idx))
                    }
                    className="text-red-600"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            <div className="rounded-lg bg-stone-50 p-3 text-xs text-stone-700 flex flex-wrap gap-4">
              <span>Live Est. {liveCalc.cal.toFixed(1)} kcal</span>
              <span>Est. {liveCalc.prot.toFixed(1)}g protein</span>
              <span>
                Allergens:{" "}
                {liveCalc.verified
                  ? [...liveCalc.allergens].join(", ") || "none (verified)"
                  : "UNVERIFIED"}
              </span>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#6E1D2F] px-5 py-2 text-sm font-medium text-[#FAF6F0] hover:bg-[#531423] cursor-pointer"
            >
              <Save className="h-4 w-4" /> Save Dish
            </button>
          </form>
        </div>
      )}

      {/* TAB 4: Shared Global Ingredients */}
      {tab === "ingredients" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-1 max-h-[540px] overflow-y-auto rounded-xl border border-stone-200 bg-white p-3">
            <button
              onClick={() => {
                setIngId(undefined);
                setIngName("");
              }}
              className="w-full rounded-lg border border-dashed border-stone-300 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              + New Ingredient
            </button>
            {ingredients.map((i) => (
              <button
                key={i.id}
                onClick={() => loadIngredient(i)}
                className={`w-full text-left rounded-lg px-3 py-1.5 text-xs flex justify-between ${
                  ingId === i.id
                    ? "bg-emerald-50 font-semibold"
                    : "hover:bg-stone-50"
                }`}
              >
                <span>{i.name}</span>
                <span className="text-stone-400">
                  {i.allergen_verified ? "verified" : "unverified"}
                </span>
              </button>
            ))}
          </div>

          <form
            onSubmit={saveIngredient}
            className="lg:col-span-2 rounded-xl border border-stone-200 bg-white p-5 space-y-4"
          >
            <h3 className="font-semibold">
              {ingId ? `Edit Ingredient #${ingId}` : "Create Ingredient"}
            </h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <input
                required
                placeholder="Name"
                value={ingName}
                onChange={(e) => setIngName(e.target.value)}
                className="rounded border px-3 py-1.5"
              />
              <select
                value={ingUnit}
                onChange={(e) =>
                  setIngUnit(e.target.value as "g" | "ml" | "piece")
                }
                className="rounded border px-3 py-1.5"
              >
                <option value="g">g</option>
                <option value="ml">ml</option>
                <option value="piece">piece</option>
              </select>
            </div>
            <div className="grid grid-cols-5 gap-2 text-xs">
              {[
                ["kcal", ingCal, setIngCal],
                ["protein", ingProt, setIngProt],
                ["carbs", ingCarb, setIngCarb],
                ["fat", ingFat, setIngFat],
                ["fiber", ingFib, setIngFib],
              ].map(([label, val, setter]) => (
                <label key={label as string} className="space-y-1">
                  <span className="text-stone-500">{label as string}/100</span>
                  <input
                    type="number"
                    step="0.1"
                    value={val as number}
                    onChange={(e) =>
                      (setter as (v: number) => void)(Number(e.target.value))
                    }
                    className="w-full rounded border px-2 py-1"
                  />
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-4 text-xs">
              {[
                ["Veg", ingVeg, setIngVeg],
                ["Vegan", ingVegan, setIngVegan],
                ["Jain", ingJain, setIngJain],
                ["Gluten-Free", ingGF, setIngGF],
                [
                  "Allergen Verified (Restaurant Confirmed)",
                  ingVerified,
                  setIngVerified,
                ],
              ].map(([label, val, setter]) => (
                <label key={label as string} className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={val as boolean}
                    onChange={(e) =>
                      (setter as (v: boolean) => void)(e.target.checked)
                    }
                  />
                  {label as string}
                </label>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <input
                placeholder="Allergens (comma-separated: dairy, nuts)"
                value={ingAllergens}
                onChange={(e) => setIngAllergens(e.target.value)}
                className="rounded border px-3 py-1.5"
              />
              <input
                type="number"
                placeholder="Removal price delta (paise)"
                value={ingDelta}
                onChange={(e) => setIngDelta(Number(e.target.value))}
                className="rounded border px-3 py-1.5"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#6E1D2F] px-5 py-2 text-sm font-medium text-[#FAF6F0] hover:bg-[#531423] cursor-pointer"
            >
              <Save className="h-4 w-4" /> Save Ingredient
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
