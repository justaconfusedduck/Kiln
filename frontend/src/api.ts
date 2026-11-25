const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8000";

export interface Nutrients {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
}

export interface FloorPlanElement {
  id: string;
  kind: "under_roof" | "open_roof" | "window" | "door";
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Restaurant {
  id: number;
  slug: string;
  name: string;
  cuisine: string;
  area: string;
  description: string;
  image_url: string;
  dish_count: number;
  min_price_paise: number;
  max_price_paise: number;
  avg_rating: number | null;
  review_count: number;
  floor_plan_elements: FloorPlanElement[];
}

export interface RecipeItem {
  ingredient_id: number;
  ingredient_name: string;
  quantity: number;
  unit: string;
  is_removable: boolean;
  default_price_delta_paise: number;
}

export interface Dish {
  id: number;
  restaurant_id: number;
  restaurant_name: string;
  name: string;
  description: string;
  image_url: string;
  role: "main" | "side" | "drink";
  base_price_paise: number;
  portion_label: string;
  allow_half_portion: boolean;
  spice_level: number;
  is_active: boolean;
  nutrients_estimated: Nutrients;
  is_veg: boolean;
  is_vegan: boolean;
  is_jain: boolean;
  is_gluten_free: boolean;
  verified_allergens: string[];
  allergen_verified: boolean;
  avg_rating: number | null;
  review_count: number;
  recipe_items: RecipeItem[];
}

export interface User {
  id: number;
  username: string;
  email: string;
  role: "diner" | "admin";
  restaurant_id: number | null;
  saved_preferences: Record<string, unknown>;
}

export interface MealDishSummary {
  id: number;
  name: string;
  role: string;
  price_paise: number;
  spice_level: number;
  nutrients_estimated: Nutrients;
}

export interface MealSuggestion {
  restaurant_id: number;
  restaurant_name: string;
  dishes: MealDishSummary[];
  total_price_paise: number;
  nutrients_estimated: Nutrients;
  score: number;
  reasons: string[];
  verified_allergens: string[];
}

export interface RestaurantMatch {
  restaurant: Restaurant;
  best_meal: MealSuggestion;
  matching_meals_count: number;
}

export interface ClosestGapOption {
  restaurant_id: number;
  restaurant_name: string;
  dishes: MealDishSummary[];
  total_price_paise: number;
  nutrients_estimated: Nutrients;
  missed: string[];
}

export interface BuilderResponse {
  suggestions: MealSuggestion[];
  recommended_restaurants: RestaurantMatch[];
  closest_option: ClosestGapOption | null;
  note: string;
}

export interface BuilderRequest {
  restaurant_id?: number | null;
  diet: "any" | "veg" | "vegan" | "jain" | "gluten_free";
  excluded_allergens: string[];
  budget_paise: number;
  min_protein_g?: number | null;
  max_calories?: number | null;
  high_protein: boolean;
  lighter: boolean;
  spice_preference?: "mild" | "medium" | "spicy" | null;
}

export interface CustomiseResponse {
  dish_id: number;
  dish_name: string;
  portion: "full" | "half";
  removed_ingredients: string[];
  unit_price_paise: number;
  nutrients_estimated: Nutrients;
  verified_allergens: string[];
  allergen_verified: boolean;
}

export interface CartItem {
  restaurant_id: number;
  dish_id: number;
  dish_name: string;
  portion: "full" | "half";
  removed_ingredient_ids: number[];
  removed_ingredients: string[];
  quantity: number;
  unit_price_paise: number;
  nutrients_estimated: Nutrients;
}

export interface OrderItem {
  id: number;
  dish_id: number | null;
  quantity: number;
  snapshot: {
    dish_name: string;
    portion: string;
    removed_ingredients: string[];
    unit_price_paise: number;
    nutrients_estimated: Nutrients;
    verified_allergens: string[];
  };
}

export interface Order {
  id: number;
  restaurant_id: number;
  restaurant_name: string;
  booking_id: number | null;
  total_price_paise: number;
  total_nutrients_snapshot: Nutrients;
  created_at: string;
  items: OrderItem[];
}

export interface Ingredient {
  id: number;
  name: string;
  unit: "g" | "ml" | "piece";
  per_100_unit_nutrients: Nutrients;
  is_veg: boolean;
  is_vegan: boolean;
  is_jain: boolean;
  is_gluten_free: boolean;
  allergens: string[];
  allergen_verified: boolean;
  default_price_delta_paise: number;
}

export interface TableStatus {
  id: number;
  restaurant_id: number;
  label: string;
  capacity: number;
  x: number;
  y: number;
  width: number;
  height: number;
  status: "available" | "too_small" | "booked";
}

export interface Booking {
  id: number;
  restaurant_id: number;
  restaurant_name: string;
  table_id: number;
  table_label: string;
  party_size: number;
  start_time: string;
  end_time: string;
  status: string;
  preorder_order_id: number | null;
}

export interface RecommendedDish {
  dish_id: number;
  restaurant_id: number;
  restaurant_name: string;
  name: string;
  role: string;
  price_paise: number;
  nutrients_estimated: Nutrients;
  score: number;
  reason: string;
  violates_hard_rules: boolean;
}

export interface RecommendationColumn {
  dishes: RecommendedDish[];
  hard_rule_violations: number;
  avg_goal_fit: number;
}

export interface RecommendationCompare {
  rule_based: RecommendationColumn;
  popular: RecommendationColumn;
  recent_avg_nutrients: Nutrients;
  note: string;
}

export interface Review {
  id: number;
  user_email: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface ReviewSummary {
  avg_rating: number | null;
  count: number;
  reviews: Review[];
}

export interface AdminOverview {
  restaurant: Restaurant;
  total_dishes: number;
  total_tables: number;
  confirmed_bookings: number;
  total_orders: number;
  total_revenue_paise: number;
  recent_bookings: {
    id: number;
    table_label: string;
    user_email: string;
    party_size: number;
    start_time: string;
    end_time: string;
    status: string;
  }[];
  recent_orders: {
    id: number;
    user_email: string;
    total_price_paise: number;
    item_summary: string;
    created_at: string;
  }[];
}

export function formatRupees(paise: number): string {
  const rs = paise / 100;
  return Number.isInteger(rs) ? `₹${rs}` : `₹${rs.toFixed(2)}`;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(body.detail || `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  login: (email: string, password: string) =>
    request<{ access_token: string; user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  register: (username: string, email: string, password: string) =>
    request<{ access_token: string; user: User }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username, email, password }),
    }),
  me: (token: string) => request<User>("/api/auth/me", {}, token),
  getRestaurants: () => request<Restaurant[]>("/api/restaurants"),
  getDishes: (opts?: { restaurantId?: number; q?: string }) => {
    const qs = new URLSearchParams();
    if (opts?.restaurantId != null)
      qs.set("restaurant_id", String(opts.restaurantId));
    if (opts?.q?.trim()) qs.set("q", opts.q.trim());
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<Dish[]>(`/api/menu/dishes${suffix}`);
  },
  suggestMeals: (payload: BuilderRequest) =>
    request<BuilderResponse>("/api/builder/suggest", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  calculateDish: (
    dishId: number,
    portion: "full" | "half",
    removed_ingredient_ids: number[]
  ) =>
    request<CustomiseResponse>(`/api/menu/dishes/${dishId}/calculate`, {
      method: "POST",
      body: JSON.stringify({ portion, removed_ingredient_ids }),
    }),
  createOrder: (
    token: string,
    items: {
      dish_id: number;
      quantity: number;
      portion: "full" | "half";
      removed_ingredient_ids: number[];
    }[]
  ) =>
    request<Order>(
      "/api/orders",
      { method: "POST", body: JSON.stringify({ items }) },
      token
    ),
  getOrders: (token: string) => request<Order[]>("/api/orders", {}, token),
  adminGetIngredients: (token: string) =>
    request<Ingredient[]>("/api/admin/ingredients", {}, token),
  adminSaveIngredient: (
    token: string,
    payload: Omit<Ingredient, "id">,
    id?: number
  ) =>
    request<Ingredient>(
      id ? `/api/admin/ingredients/${id}` : "/api/admin/ingredients",
      { method: id ? "PUT" : "POST", body: JSON.stringify(payload) },
      token
    ),
  adminGetDishes: (token: string) =>
    request<Dish[]>("/api/admin/dishes", {}, token),
  adminGetOverview: (token: string) =>
    request<AdminOverview>("/api/admin/overview", {}, token),
  adminSaveDish: (token: string, payload: Record<string, unknown>, id?: number) =>
    request<Dish>(
      id ? `/api/admin/dishes/${id}` : "/api/admin/dishes",
      { method: id ? "PUT" : "POST", body: JSON.stringify(payload) },
      token
    ),
  getTables: (restaurantId: number, start?: string, duration = 60, partySize = 2) => {
    const qs = new URLSearchParams({
      restaurant_id: String(restaurantId),
      duration: String(duration),
      party_size: String(partySize),
    });
    if (start) qs.set("start", start);
    return request<TableStatus[]>(`/api/bookings/tables?${qs.toString()}`);
  },
  saveTableLayout: (
    token: string,
    tables: {
      id?: number | null;
      label: string;
      capacity: number;
      x: number;
      y: number;
      width: number;
      height: number;
    }[],
    floor_plan_elements?: FloorPlanElement[]
  ) =>
    request<TableStatus[]>(
      "/api/admin/tables/layout",
      {
        method: "PUT",
        body: JSON.stringify({
          tables: tables.map(({ id, label, capacity, x, y, width, height }) => ({
            id: id && id > 0 ? id : null,
            label,
            capacity,
            x,
            y,
            width,
            height,
          })),
          floor_plan_elements,
        }),
      },
      token
    ),
  createBooking: (
    token: string,
    payload: {
      table_id: number;
      start_time: string;
      duration_minutes: 60 | 90;
      party_size: number;
      preorder_items: {
        dish_id: number;
        quantity: number;
        portion: "full" | "half";
        removed_ingredient_ids: number[];
      }[];
    }
  ) =>
    request<Booking>(
      "/api/bookings",
      { method: "POST", body: JSON.stringify(payload) },
      token
    ),
  getMyBookings: (token: string) =>
    request<Booking[]>("/api/bookings/mine", {}, token),
  cancelBooking: (token: string, id: number) =>
    request<Booking>(`/api/bookings/${id}/cancel`, { method: "POST" }, token),
  updatePreferences: (token: string, prefs: Record<string, unknown>) =>
    request<User>(
      "/api/auth/preferences",
      { method: "PATCH", body: JSON.stringify(prefs) },
      token
    ),
  compareRecommendations: (token: string) =>
    request<RecommendationCompare>("/api/recommendations/compare", {}, token),
  getRestaurantReviews: (restaurantId: number) =>
    request<ReviewSummary>(`/api/restaurants/${restaurantId}/reviews`),
  submitRestaurantReview: (
    token: string,
    restaurantId: number,
    rating: number,
    comment: string
  ) =>
    request<ReviewSummary>(
      `/api/restaurants/${restaurantId}/reviews`,
      { method: "POST", body: JSON.stringify({ rating, comment }) },
      token
    ),
  getDishReviews: (dishId: number) =>
    request<ReviewSummary>(`/api/dishes/${dishId}/reviews`),
  submitDishReview: (
    token: string,
    dishId: number,
    rating: number,
    comment: string
  ) =>
    request<ReviewSummary>(
      `/api/dishes/${dishId}/reviews`,
      { method: "POST", body: JSON.stringify({ rating, comment }) },
      token
    ),
};
