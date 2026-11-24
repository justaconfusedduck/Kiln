import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { api, CartItem, CustomiseResponse, Dish, formatRupees } from "../api";

interface Props {
  dish: Dish;
  onClose: () => void;
  onAdd: (item: CartItem) => void;
}

export default function DishCustomiserModal({ dish, onClose, onAdd }: Props) {
  const [portion, setPortion] = useState<"full" | "half">("full");
  const [removedIds, setRemovedIds] = useState<number[]>([]);
  const [preview, setPreview] = useState<CustomiseResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setError(null);
    api
      .calculateDish(dish.id, portion, removedIds)
      .then((res) => {
        if (active) setPreview(res);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [dish.id, portion, removedIds]);

  const toggleRemove = (id: number) => {
    setRemovedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const removable = dish.recipe_items.filter((ri) => ri.is_removable);

  const handleAdd = () => {
    if (!preview) return;
    onAdd({
      restaurant_id: dish.restaurant_id,
      dish_id: dish.id,
      dish_name: dish.name,
      portion,
      removed_ingredient_ids: removedIds,
      removed_ingredients: preview.removed_ingredients,
      quantity: 1,
      unit_price_paise: preview.unit_price_paise,
      nutrients_estimated: preview.nutrients_estimated,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold">{dish.name}</h3>
            <p className="text-xs text-stone-500">{dish.portion_label}</p>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-stone-500 hover:bg-stone-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-medium text-stone-600">
            Portion Size
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPortion("full")}
              className={`flex-1 rounded-lg border py-2 text-sm font-medium ${
                portion === "full"
                  ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                  : "border-stone-200"
              }`}
            >
              Full (100%)
            </button>
            <button
              type="button"
              disabled={!dish.allow_half_portion}
              onClick={() => setPortion("half")}
              className={`flex-1 rounded-lg border py-2 text-sm font-medium disabled:opacity-40 ${
                portion === "half"
                  ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                  : "border-stone-200"
              }`}
            >
              Half (50% est. nutrients)
            </button>
          </div>
        </div>

        {removable.length > 0 && (
          <div className="space-y-2">
            <span className="block text-xs font-medium text-stone-600">
              Remove Ingredients
            </span>
            <div className="space-y-1.5">
              {removable.map((ri) => (
                <label
                  key={ri.ingredient_id}
                  className="flex items-center justify-between rounded-lg border border-stone-200 px-3 py-2 text-sm cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={removedIds.includes(ri.ingredient_id)}
                      onChange={() => toggleRemove(ri.ingredient_id)}
                    />
                    Remove {ri.ingredient_name} ({ri.quantity}
                    {ri.unit})
                  </span>
                  {ri.default_price_delta_paise > 0 && (
                    <span className="text-xs text-emerald-700">
                      -{formatRupees(ri.default_price_delta_paise)}
                    </span>
                  )}
                </label>
              ))}
            </div>
          </div>
        )}

        {error && <p className="text-xs text-red-600">{error}</p>}

        {preview && (
          <div className="rounded-lg bg-stone-50 p-3 space-y-1 text-xs">
            <div className="flex justify-between font-semibold text-sm text-stone-900">
              <span>Updated Price</span>
              <span>{formatRupees(preview.unit_price_paise)}</span>
            </div>
            <div className="flex flex-wrap gap-3 text-stone-600">
              <span>Est. {preview.nutrients_estimated.calories} kcal</span>
              <span>Est. {preview.nutrients_estimated.protein_g}g P</span>
              <span>Est. {preview.nutrients_estimated.carbs_g}g C</span>
              <span>Est. {preview.nutrients_estimated.fat_g}g F</span>
              <span>Est. {preview.nutrients_estimated.fiber_g}g Fib</span>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            onClick={onClose}
            className="rounded-lg border border-stone-200 px-4 py-2 text-sm"
          >
            Cancel
          </button>
          <button
            onClick={handleAdd}
            disabled={!preview}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            Add to Plate
          </button>
        </div>
      </div>
    </div>
  );
}

