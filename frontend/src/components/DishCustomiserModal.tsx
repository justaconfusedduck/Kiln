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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1514]/50 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-md bg-[#FAF6F0] border border-[#E5DDD2] p-6 shadow-xl space-y-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="eyebrow text-[#6E1D2F] mb-1">Customise dish</div>
            <h3 className="text-xl font-medium tracking-[-0.02em] text-[#1A1514]">
              {dish.name}
            </h3>
            <p className="text-xs text-[#6B5E57]">{dish.portion_label}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close customiser"
            className="p-1 text-[#6B5E57] hover:text-[#1A1514] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2">
          <span className="eyebrow block text-[#6B5E57]">Portion size</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPortion("full")}
              className={`flex-1 rounded-[2px] border py-2.5 text-xs font-medium cursor-pointer transition ${
                portion === "full"
                  ? "border-[#6E1D2F] bg-[#6E1D2F] text-[#FAF6F0]"
                  : "border-[#E5DDD2] bg-white text-[#1A1514]"
              }`}
            >
              Full (100%)
            </button>
            <button
              type="button"
              disabled={!dish.allow_half_portion}
              onClick={() => setPortion("half")}
              className={`flex-1 rounded-[2px] border py-2.5 text-xs font-medium disabled:opacity-40 cursor-pointer transition ${
                portion === "half"
                  ? "border-[#6E1D2F] bg-[#6E1D2F] text-[#FAF6F0]"
                  : "border-[#E5DDD2] bg-white text-[#1A1514]"
              }`}
            >
              Half (50% est. nutrients)
            </button>
          </div>
        </div>

        {removable.length > 0 && (
          <div className="space-y-2">
            <span className="eyebrow block text-[#6B5E57]">
              Remove ingredients
            </span>
            <div className="space-y-1.5">
              {removable.map((ri) => (
                <label
                  key={ri.ingredient_id}
                  className="flex items-center justify-between rounded-[2px] border border-[#E5DDD2] bg-white px-3 py-2.5 text-xs cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-[#1A1514]">
                    <input
                      type="checkbox"
                      checked={removedIds.includes(ri.ingredient_id)}
                      onChange={() => toggleRemove(ri.ingredient_id)}
                      className="accent-[#6E1D2F]"
                    />
                    Remove {ri.ingredient_name} ({ri.quantity}
                    {ri.unit})
                  </span>
                  {ri.default_price_delta_paise > 0 && (
                    <span className="text-[#2E6B4E] font-medium">
                      -{formatRupees(ri.default_price_delta_paise)}
                    </span>
                  )}
                </label>
              ))}
            </div>
          </div>
        )}

        {error && <p className="text-xs text-red-700">{error}</p>}

        {preview && (
          <div className="bg-white border border-[#E5DDD2] p-4 space-y-1.5">
            <div className="flex justify-between font-semibold text-sm text-[#1A1514]">
              <span>Updated Price</span>
              <span className="text-[#6E1D2F]">
                {formatRupees(preview.unit_price_paise)}
              </span>
            </div>
            <div className="flex flex-wrap gap-3 text-[11px] text-[#6B5E57]">
              <span>Est. {preview.nutrients_estimated.calories} kcal</span>
              <span>Est. {preview.nutrients_estimated.protein_g}g P</span>
              <span>Est. {preview.nutrients_estimated.carbs_g}g C</span>
              <span>Est. {preview.nutrients_estimated.fat_g}g F</span>
              <span>Est. {preview.nutrients_estimated.fiber_g}g Fib</span>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-1">
          <button
            onClick={onClose}
            className="rounded-[2px] border border-[#E5DDD2] bg-white px-4 py-2 text-xs font-medium text-[#6B5E57] hover:border-[#1A1514] cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleAdd}
            disabled={!preview}
            className="rounded-[2px] bg-[#6E1D2F] px-5 py-2 text-xs font-medium text-[#FAF6F0] hover:bg-[#531423] disabled:opacity-50 cursor-pointer"
          >
            Add to Plate
          </button>
        </div>
      </div>
    </div>
  );
}
