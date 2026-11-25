import { useEffect, useState } from "react";
import { Star, X } from "lucide-react";
import { api, ReviewSummary } from "../api";

interface Props {
  kind: "restaurant" | "dish";
  targetId: number;
  title: string;
  token: string | null;
  canSubmit?: boolean;
  onClose: () => void;
  onRequireLogin: () => void;
  onUpdated: () => void;
}

export default function ReviewsModal({
  kind,
  targetId,
  title,
  token,
  canSubmit = false,
  onClose,
  onRequireLogin,
  onUpdated,
}: Props) {
  const [data, setData] = useState<ReviewSummary | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const req =
      kind === "restaurant"
        ? api.getRestaurantReviews(targetId)
        : api.getDishReviews(targetId);
    req.then(setData).catch((e) => setError(e.message));
  }, [kind, targetId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onClose();
      onRequireLogin();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated =
        kind === "restaurant"
          ? await api.submitRestaurantReview(token, targetId, rating, comment)
          : await api.submitDishReview(token, targetId, rating, comment);
      setData(updated);
      setComment("");
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save review");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1514]/50 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-lg bg-[#FAF6F0] border border-[#E5DDD2] p-6 shadow-xl space-y-4 max-h-[85vh] flex flex-col">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="eyebrow text-[#6E1D2F]">
              {kind === "restaurant" ? "Restaurant reviews" : "Dish reviews"}
            </span>
            <h3 className="text-xl font-medium tracking-[-0.02em] text-[#1A1514]">
              {title}
            </h3>
            {data && (
              <div className="flex items-center gap-1.5 text-xs text-[#6B5E57] mt-0.5">
                <Star className="h-3.5 w-3.5 fill-[#C5A059] text-[#C5A059]" />
                <span>
                  {data.avg_rating !== null
                    ? `${data.avg_rating} / 5 (${data.count} review${data.count === 1 ? "" : "s"})`
                    : "No reviews yet"}
                </span>
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close reviews"
            className="p-1 text-[#6B5E57] hover:text-[#1A1514] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {canSubmit ? (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-[#E5DDD2] p-4 space-y-3"
          >
            <div className="flex items-center gap-2">
              <span className="eyebrow text-[#6B5E57]">Your rating</span>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`Rate ${n} stars`}
                    onClick={() => setRating(n)}
                    className="p-0.5 cursor-pointer"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        n <= rating
                          ? "fill-[#C5A059] text-[#C5A059]"
                          : "text-[#E5DDD2]"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <textarea
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={
                kind === "restaurant"
                  ? "Share ambience, seating, or service feedback..."
                  : "Share taste, portion, or macro feedback for this dish..."
              }
              className="w-full rounded-[2px] border border-[#E5DDD2] bg-[#FAF6F0]/50 px-3 py-2 text-xs focus:border-[#6E1D2F] focus:outline-none"
            />
            {error && <p className="text-xs text-red-700">{error}</p>}
            <button
              type="submit"
              disabled={saving}
              className="rounded-[2px] bg-[#6E1D2F] px-4 py-1.5 text-xs font-medium text-[#FAF6F0] hover:bg-[#531423] disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving..." : "Submit review"}
            </button>
          </form>
        ) : (
          <div className="bg-white border border-[#E5DDD2] px-3.5 py-2.5 text-xs text-[#6B5E57]">
            Verified reviews only: order this{" "}
            {kind === "restaurant" ? "restaurant" : "dish"} first, then rate it
            from <strong>History &amp; picks</strong>.
          </div>
        )}

        <div className="overflow-y-auto flex-1 space-y-2.5 pr-1">
          {data?.reviews.length === 0 && (
            <p className="text-xs text-[#6B5E57] py-6 text-center">
              Be the first to leave a review.
            </p>
          )}
          {data?.reviews.map((r) => (
            <div
              key={r.id}
              className="bg-white border border-[#E5DDD2] p-3.5 space-y-1 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-medium text-[#1A1514]">
                  {r.user_email}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#6E1D2F]">
                  <Star className="h-3 w-3 fill-[#C5A059] text-[#C5A059]" />
                  {r.rating}/5
                </span>
              </div>
              {r.comment && <p className="text-[#6B5E57]">{r.comment}</p>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
