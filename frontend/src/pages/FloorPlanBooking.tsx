import { useEffect, useState } from "react";
import { Calendar, Plus, Save, Trash2 } from "lucide-react";
import {
  api,
  Booking,
  CartItem,
  FloorPlanElement,
  Restaurant,
  TableStatus,
  User,
} from "../api";
import FloorPlanCanvas from "../components/FloorPlanCanvas";

const SLOTS: string[] = [];
for (let h = 11; h <= 20; h++) {
  SLOTS.push(`${String(h).padStart(2, "0")}:00`);
  SLOTS.push(`${String(h).padStart(2, "0")}:30`);
}
SLOTS.push("21:00");

interface Props {
  restaurant: Restaurant;
  restaurants: Restaurant[];
  onSwitchRestaurant: (r: Restaurant) => void;
  token: string | null;
  user: User | null;
  cart: CartItem[];
  onClearCart: () => void;
  defaultAttachPlate?: boolean;
  initialAdminMode?: boolean;
  hideRestaurantSwitcher?: boolean;
  onRequireLogin: () => void;
  onRefreshRestaurants: () => void;
}

export default function FloorPlanBooking({
  restaurant,
  restaurants,
  onSwitchRestaurant,
  token,
  user,
  cart,
  onClearCart,
  defaultAttachPlate = false,
  initialAdminMode = false,
  hideRestaurantSwitcher = false,
  onRequireLogin,
  onRefreshRestaurants,
}: Props) {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [slot, setSlot] = useState("13:00");
  const [duration, setDuration] = useState<60 | 90>(60);
  const [partySize, setPartySize] = useState(2);
  const [attachCart, setAttachCart] = useState(defaultAttachPlate);
  const [adminMode, setAdminMode] = useState(initialAdminMode);

  const [tables, setTables] = useState<TableStatus[]>([]);
  const [elements, setElements] = useState<FloorPlanElement[]>(
    restaurant.floor_plan_elements || []
  );
  const [selectedTableId, setSelectedTableId] = useState<number | null>(null);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(
    null
  );
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canEditLayout =
    user?.role === "admin" && user.restaurant_id === restaurant.id;
  const matchingCart = cart.filter((c) => c.restaurant_id === restaurant.id);
  const startIso = `${date}T${slot}:00+05:30`;

  const loadTables = () => {
    api
      .getTables(restaurant.id, startIso, duration, partySize)
      .then(setTables)
      .catch((e) => setError(e.message));
  };

  const loadMine = () => {
    if (!token) {
      setBookings([]);
      return;
    }
    api
      .getMyBookings(token)
      .then(setBookings)
      .catch(() => {});
  };

  useEffect(() => {
    setElements(restaurant.floor_plan_elements || []);
  }, [restaurant.id, restaurant.floor_plan_elements]);

  useEffect(() => {
    if (!canEditLayout) setAdminMode(false);
    loadTables();
    setSelectedTableId(null);
    setSelectedElementId(null);
  }, [restaurant.id, date, slot, duration, partySize, canEditLayout]);

  useEffect(() => {
    loadMine();
  }, [token]);

  useEffect(() => {
    setAttachCart(defaultAttachPlate);
  }, [defaultAttachPlate]);

  const selectedTable = tables.find((t) => t.id === selectedTableId) ?? null;
  const selectedElement =
    elements.find((e) => e.id === selectedElementId) ?? null;

  const handleBook = async () => {
    if (!token) {
      onRequireLogin();
      return;
    }
    if (!selectedTable) {
      setError("Please select an available table.");
      return;
    }
    setError(null);
    setMsg(null);
    try {
      const b = await api.createBooking(token, {
        table_id: selectedTable.id,
        start_time: startIso,
        duration_minutes: duration,
        party_size: partySize,
        preorder_items:
          attachCart && matchingCart.length > 0
            ? matchingCart.map((c) => ({
                dish_id: c.dish_id,
                quantity: c.quantity,
                portion: c.portion,
                removed_ingredient_ids: c.removed_ingredient_ids,
              }))
            : [],
      });
      if (attachCart && matchingCart.length > 0) onClearCart();
      setMsg(
        `Booked ${b.table_label} at ${b.restaurant_name} for ${b.party_size}${b.preorder_order_id ? ` with pre-order #${b.preorder_order_id}` : ""}.`
      );
      setSelectedTableId(null);
      loadTables();
      loadMine();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Booking failed");
      loadTables();
    }
  };

  const handleAddTable = () => {
    const tempId = -Date.now();
    const nextNum = tables.length + 1;
    const newTable: TableStatus = {
      id: tempId,
      restaurant_id: restaurant.id,
      label: `T${nextNum}`,
      capacity: 4,
      x: 340,
      y: 200,
      width: 100,
      height: 65,
      status: "available",
    };
    setTables((prev) => [...prev, newTable]);
    setSelectedTableId(tempId);
    setSelectedElementId(null);
  };

  const handleAddElement = (kind: FloorPlanElement["kind"]) => {
    const defaults: Record<
      FloorPlanElement["kind"],
      { label: string; width: number; height: number }
    > = {
      under_roof: { label: "Under Roof", width: 260, height: 220 },
      open_roof: { label: "Open Roof", width: 260, height: 220 },
      window: { label: "Window", width: 120, height: 14 },
      door: { label: "Door", width: 80, height: 16 },
    };
    const d = defaults[kind];
    const id = `${kind}-${Date.now()}`;
    const el: FloorPlanElement = {
      id,
      kind,
      label: d.label,
      x: 60,
      y: 60,
      width: d.width,
      height: d.height,
    };
    setElements((prev) => [...prev, el]);
    setSelectedElementId(id);
    setSelectedTableId(null);
  };

  const handleSaveLayout = async () => {
    if (!token) return;
    setError(null);
    setMsg(null);
    try {
      const saved = await api.saveTableLayout(token, tables, elements);
      setTables(saved);
      setSelectedTableId(null);
      setSelectedElementId(null);
      onRefreshRestaurants();
      setMsg("Floor plan (tables, seats, zones, windows & doors) saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save layout");
    }
  };

  const handleCancel = async (id: number) => {
    if (!token) return;
    await api.cancelBooking(token, id);
    loadTables();
    loadMine();
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5DDD2] p-5 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap gap-3">
          {!hideRestaurantSwitcher && (
            <label className="text-xs space-y-1">
              <span className="block text-stone-600">Restaurant</span>
              <select
                value={restaurant.id}
                onChange={(e) => {
                  const found = restaurants.find(
                    (r) => r.id === Number(e.target.value)
                  );
                  if (found) onSwitchRestaurant(found);
                }}
                className="rounded border px-2.5 py-1.5 text-sm font-medium"
              >
                {restaurants.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="text-xs space-y-1">
            <span className="block text-stone-600">Date</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded border px-2.5 py-1.5 text-sm"
            />
          </label>
          <label className="text-xs space-y-1">
            <span className="block text-stone-600">Start (IST)</span>
            <select
              value={slot}
              onChange={(e) => setSlot(e.target.value)}
              className="rounded border px-2.5 py-1.5 text-sm"
            >
              {SLOTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs space-y-1">
            <span className="block text-stone-600">Duration</span>
            <select
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value) as 60 | 90)}
              className="rounded border px-2.5 py-1.5 text-sm"
            >
              <option value={60}>60 min</option>
              <option value={90}>90 min</option>
            </select>
          </label>
          <label className="text-xs space-y-1">
            <span className="block text-stone-600">Party Size</span>
            <input
              type="number"
              min={1}
              max={20}
              value={partySize}
              onChange={(e) => setPartySize(Number(e.target.value))}
              className="w-20 rounded border px-2.5 py-1.5 text-sm"
            />
          </label>
        </div>

        {canEditLayout && (
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={adminMode}
                onChange={(e) => setAdminMode(e.target.checked)}
              />
              Edit Floor Plan
            </label>
            {adminMode && (
              <button
                onClick={handleSaveLayout}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-700"
              >
                <Save className="h-3.5 w-3.5" /> Save Layout
              </button>
            )}
          </div>
        )}
      </div>

      {/* Full-Fledged Admin Toolbar */}
      {adminMode && (
        <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-sky-900">
              Floor Plan Tools ({tables.length} tables)
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleAddTable}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-sky-700"
              >
                <Plus className="h-3.5 w-3.5" /> Add Table
              </button>
              <button
                type="button"
                onClick={() => handleAddElement("under_roof")}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium hover:bg-stone-50"
              >
                + Under Roof
              </button>
              <button
                type="button"
                onClick={() => handleAddElement("open_roof")}
                className="rounded-lg border border-sky-300 bg-white px-2.5 py-1 text-xs font-medium text-sky-800 hover:bg-sky-50"
              >
                + Open Roof
              </button>
              <button
                type="button"
                onClick={() => handleAddElement("window")}
                className="rounded-lg border border-sky-400 bg-white px-2.5 py-1 text-xs font-medium text-sky-700 hover:bg-sky-50"
              >
                + Window
              </button>
              <button
                type="button"
                onClick={() => handleAddElement("door")}
                className="rounded-lg border border-amber-400 bg-white px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-50"
              >
                + Door
              </button>
            </div>
          </div>

          {selectedTable && (
            <div className="flex flex-wrap items-end gap-3 rounded-lg border border-sky-200 bg-white p-3 text-xs">
              <label className="space-y-1">
                <span className="block text-stone-500">Table Label</span>
                <input
                  value={selectedTable.label}
                  onChange={(e) =>
                    setTables((prev) =>
                      prev.map((t) =>
                        t.id === selectedTable.id
                          ? { ...t, label: e.target.value }
                          : t
                      )
                    )
                  }
                  className="w-24 rounded border px-2 py-1"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-stone-500">Seats</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={selectedTable.capacity}
                  onChange={(e) =>
                    setTables((prev) =>
                      prev.map((t) =>
                        t.id === selectedTable.id
                          ? { ...t, capacity: Number(e.target.value) }
                          : t
                      )
                    )
                  }
                  className="w-20 rounded border px-2 py-1"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-stone-500">Width</span>
                <input
                  type="number"
                  min={40}
                  max={260}
                  value={selectedTable.width}
                  onChange={(e) =>
                    setTables((prev) =>
                      prev.map((t) =>
                        t.id === selectedTable.id
                          ? { ...t, width: Number(e.target.value) }
                          : t
                      )
                    )
                  }
                  className="w-20 rounded border px-2 py-1"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-stone-500">Height</span>
                <input
                  type="number"
                  min={40}
                  max={200}
                  value={selectedTable.height}
                  onChange={(e) =>
                    setTables((prev) =>
                      prev.map((t) =>
                        t.id === selectedTable.id
                          ? { ...t, height: Number(e.target.value) }
                          : t
                      )
                    )
                  }
                  className="w-20 rounded border px-2 py-1"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  setTables((prev) =>
                    prev.filter((t) => t.id !== selectedTable.id)
                  );
                  setSelectedTableId(null);
                }}
                className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1 text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove Table
              </button>
            </div>
          )}

          {selectedElement && (
            <div className="flex flex-wrap items-end gap-3 rounded-lg border border-sky-200 bg-white p-3 text-xs">
              <span className="font-medium text-stone-700 capitalize">
                {selectedElement.kind.replace("_", " ")}
              </span>
              <label className="space-y-1">
                <span className="block text-stone-500">Label</span>
                <input
                  value={selectedElement.label}
                  onChange={(e) =>
                    setElements((prev) =>
                      prev.map((el) =>
                        el.id === selectedElement.id
                          ? { ...el, label: e.target.value }
                          : el
                      )
                    )
                  }
                  className="w-36 rounded border px-2 py-1"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-stone-500">Width</span>
                <input
                  type="number"
                  min={10}
                  max={780}
                  value={selectedElement.width}
                  onChange={(e) =>
                    setElements((prev) =>
                      prev.map((el) =>
                        el.id === selectedElement.id
                          ? { ...el, width: Number(e.target.value) }
                          : el
                      )
                    )
                  }
                  className="w-20 rounded border px-2 py-1"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-stone-500">Height</span>
                <input
                  type="number"
                  min={10}
                  max={460}
                  value={selectedElement.height}
                  onChange={(e) =>
                    setElements((prev) =>
                      prev.map((el) =>
                        el.id === selectedElement.id
                          ? { ...el, height: Number(e.target.value) }
                          : el
                      )
                    )
                  }
                  className="w-20 rounded border px-2 py-1"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  setElements((prev) =>
                    prev.filter((el) => el.id !== selectedElement.id)
                  );
                  setSelectedElementId(null);
                }}
                className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1 text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </button>
            </div>
          )}
        </div>
      )}

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
          {msg}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </div>
      )}

      <FloorPlanCanvas
        tables={tables}
        elements={elements}
        adminMode={adminMode}
        selectedTableId={selectedTableId}
        selectedElementId={selectedElementId}
        onSelectTable={(t) => {
          setSelectedTableId(t.id);
          setSelectedElementId(null);
        }}
        onSelectElement={(el) => {
          setSelectedElementId(el.id);
          setSelectedTableId(null);
        }}
        onMoveTable={(id, x, y) =>
          setTables((prev) =>
            prev.map((t) => (t.id === id ? { ...t, x, y } : t))
          )
        }
        onMoveElement={(id, x, y) =>
          setElements((prev) =>
            prev.map((el) => (el.id === id ? { ...el, x, y } : el))
          )
        }
      />

      {!adminMode && selectedTable && (
        <div className="rounded-xl border border-emerald-200 bg-white p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 text-sm">
            <div className="font-semibold">
              Reserve {selectedTable.label} (seats {selectedTable.capacity})
            </div>
            <div className="text-xs text-stone-600">
              {date} at {slot} IST · {duration} min · party of {partySize}
            </div>
            {matchingCart.length > 0 && (
              <label className="flex items-center gap-1.5 text-xs text-emerald-800 pt-1">
                <input
                  type="checkbox"
                  checked={attachCart}
                  onChange={(e) => setAttachCart(e.target.checked)}
                />
                Attach current plate ({matchingCart.length} item
                {matchingCart.length === 1 ? "" : "s"}) as pre-order
              </label>
            )}
          </div>
          <button
            onClick={handleBook}
            className="rounded-[2px] bg-[#6E1D2F] px-5 py-2 text-sm font-medium text-[#FAF6F0] hover:bg-[#531423] cursor-pointer transition"
          >
            Confirm Booking
          </button>
        </div>
      )}

      {bookings.length > 0 && (
        <section className="rounded-xl border border-stone-200 bg-white p-4 space-y-3">
          <h3 className="flex items-center gap-2 font-semibold text-sm">
            <Calendar className="h-4 w-4 text-emerald-600" /> Your Bookings
          </h3>
          <ul className="divide-y divide-stone-100 text-xs">
            {bookings.map((b) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <span>
                  <strong>
                    {b.restaurant_name} — {b.table_label}
                  </strong>{" "}
                  · party of {b.party_size} ·{" "}
                  {new Date(b.start_time).toLocaleString()} →{" "}
                  {new Date(b.end_time).toLocaleTimeString()}
                  {b.preorder_order_id && ` · Pre-order #${b.preorder_order_id}`}
                </span>
                <span className="flex items-center gap-2">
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
                      onClick={() => handleCancel(b.id)}
                      className="rounded border border-red-200 px-2 py-0.5 text-red-600 hover:bg-red-50"
                    >
                      Cancel
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
