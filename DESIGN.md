# Nutrition-Based Restaurant App — System Design (`DESIGN.md`)

Companion specification to [Nutrition-Based Restaurant App Project Plan.md](./Nutrition-Based%20Restaurant%20App%20Project%20Plan.md).

---

## 1. Goals & Scope

- **Primary goal:** Portfolio / interview showcase built on realistic synthetic Indian canteen data (~30 dishes), structured so real restaurant recipes/IFCT data can drop in later.
- **Core differentiator:** Deterministic recipe-derived nutrition + explainable meal builder that strictly enforces hard dietary/allergen/budget rules before ranking by soft preferences and order history.
- **Safety rules:**
  - All nutrient numbers are labelled as **estimates** in API responses and UI.
  - Allergens come strictly from **restaurant-verified** flags on ingredients/dishes — never inferred or guessed.
- **In-scope stages:** All 4 stages end-to-end (Meal Builder → Customisation & Menu Editor → Floor-Plan Table Booking → Order History & Rule-Based Recommendations).

---

## 2. Architecture & Tech Stack

**Pattern:** Modular monolith in a single repository (`backend/`, `frontend/`, `docker-compose.yml`). Single PostgreSQL database provides transactional guarantees across menu updates, order snapshots, and concurrent bookings without microservice overhead.

| Layer | Choice | Why |
| --- | --- | --- |
| Backend API | **FastAPI** (Python 3.12+, sync route handlers) | Built-in Pydantic validation, automatic `/docs` OpenAPI UI, clean Python scoring logic |
| Database | **PostgreSQL 16** (via Docker Compose) | Native `tstzrange` + `EXCLUDE USING gist` prevents double bookings at the DB level; `JSONB` stores immutable order snapshots |
| ORM & Migrations | **SQLAlchemy 2.0** (sync `psycopg` v3) + **Alembic** | Explicit transactions, zero async-session footguns, versioned schema + `btree_gist` setup |
| Auth | Email/password (`hashlib.scrypt` + `PyJWT` bearer token) | `diner` and `admin` roles + unauthenticated guest browsing/meal-building |
| Frontend | **React 19 + Vite + TypeScript + Tailwind CSS + Lucide** | Fast SPA; native SVG + pointer events for floor plan (no heavy drag/drop or date-picker libs) |
| Testing | **pytest** + FastAPI `TestClient` + `ThreadPoolExecutor` | Property/invariant checks on hard rules + real multi-connection concurrent booking test |

### Repository Layout

```text
Restro_booking/
├── Nutrition-Based Restaurant App Project Plan.md   # Original brief (untouched)
├── DESIGN.md                                        # This specification
├── docker-compose.yml                               # PostgreSQL 16 service
├── backend/
│   ├── pyproject.toml
│   ├── alembic.ini
│   ├── alembic/
│   │   └── versions/
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, router registration
│   │   ├── config.py            # Env settings (DATABASE_URL, JWT_SECRET)
│   │   ├── db.py                # SQLAlchemy engine & get_db dependency
│   │   ├── models.py            # All SQLAlchemy ORM tables
│   │   ├── schemas.py           # Pydantic request/response contracts
│   │   ├── auth.py              # Password hashing, JWT issue/verify, role guards
│   │   ├── seed.py              # ~30 synthetic Indian canteen dishes & ingredients
│   │   ├── services/
│   │   │   ├── nutrition.py     # Recipe -> dish nutrients, customisation math
│   │   │   ├── builder.py       # Exhaustive 1-3 dish combo filter, scorer & reasons
│   │   │   └── recommend.py     # Stage 4 rule-based scorer vs popular baseline
│   │   └── routers/
│   │       ├── auth.py
│   │       ├── menu.py          # Public menu + customisation preview + admin CRUD
│   │       ├── builder.py       # Meal suggestion endpoint
│   │       ├── orders.py        # Checkout + immutable snapshot + history
│   │       ├── bookings.py      # Floor-plan layout + concurrency-safe reservations
│   │       └── recommend.py     # Personalised vs popular comparison
│   └── tests/
│       ├── conftest.py
│       ├── test_builder_invariants.py
│       ├── test_customisation_and_snapshots.py
│       ├── test_booking_concurrency.py
│       └── test_recommendations.py
└── frontend/
    ├── package.json
    ├── vite.config.ts
    └── src/
        ├── api.ts               # Typed fetch wrapper
        ├── App.tsx
        ├── pages/
        │   ├── MenuAndBuilder.tsx
        │   ├── FloorPlanBooking.tsx
        │   ├── OrderHistory.tsx
        │   └── AdminDashboard.tsx
        └── components/
            ├── MealBuilderForm.tsx
            ├── DishCustomiserModal.tsx
            ├── FloorPlanCanvas.tsx
            └── RecommendationCompare.tsx
```

---

## 3. Data Model (PostgreSQL)

### 3.1 Core Tables

```mermaid
erDiagram
    USERS ||--o{ ORDERS : places
    USERS ||--o{ BOOKINGS : reserves
    DISHES ||--|{ RECIPE_ITEMS : contains
    INGREDIENTS ||--o{ RECIPE_ITEMS : used_in
    ORDERS ||--|{ ORDER_ITEMS : snapshots
    DINING_TABLES ||--o{ BOOKINGS : hosts
    BOOKINGS ||--o| ORDERS : optional_preorder
```

1. **`users`**
   - `id` (PK), `email` (unique), `password_hash`, `role` (`'diner' | 'admin'`), `saved_preferences` (`JSONB` — default diet, verified allergen exclusions, macro targets), `created_at`.

2. **`ingredients`**
   - `id` (PK), `name` (unique), `unit` (`'g' | 'ml' | 'piece'`), `per_100_unit_nutrients` (`JSONB`: `{calories, protein_g, carbs_g, fat_g, fiber_g}`).
   - Dietary flags (boolean): `is_veg`, `is_vegan`, `is_jain`, `is_gluten_free`.
   - `allergens` (`TEXT[]`, e.g. `{'dairy','nuts','soy','gluten','egg'}`), `allergen_verified` (`BOOLEAN NOT NULL DEFAULT false`).
   - `default_price_delta_paise` (`INTEGER NOT NULL DEFAULT 0` — optional refund/discount when removed).

3. **`dishes`**
   - `id` (PK), `name`, `description`, `role` (`'main' | 'side' | 'drink'`), `base_price_paise` (`INTEGER`), `portion_label` (e.g. `'1 bowl (250g)'`), `allow_half_portion` (`BOOLEAN DEFAULT true`), `spice_level` (`SMALLINT` 0–3), `is_active` (`BOOLEAN DEFAULT true`).

4. **`recipe_items`**
   - `id` (PK), `dish_id` (FK → `dishes`), `ingredient_id` (FK → `ingredients`), `quantity` (`NUMERIC(8,2)`), `is_removable` (`BOOLEAN DEFAULT false`).
   - Unique on `(dish_id, ingredient_id)`.

5. **`dining_tables`**
   - `id` (PK), `label` (e.g. `'T1'`), `capacity` (`SMALLINT`), `x` (`INTEGER`), `y` (`INTEGER`), `width` (`INTEGER`), `height` (`INTEGER`), `is_active` (`BOOLEAN DEFAULT true`).

6. **`bookings`**
   - `id` (PK), `table_id` (FK → `dining_tables`), `user_id` (FK → `users`), `party_size` (`SMALLINT`), `slot_range` (`TSTZRANGE NOT NULL`), `status` (`'confirmed' | 'cancelled'`), `created_at`.
   - **Concurrency constraint (Alembic migration):**
     ```sql
     CREATE EXTENSION IF NOT EXISTS btree_gist;

     ALTER TABLE bookings
     ADD CONSTRAINT no_overlapping_confirmed_bookings
     EXCLUDE USING gist (
       table_id WITH =,
       slot_range WITH &&
     )
     WHERE (status = 'confirmed');
     ```

7. **`orders`** & **`order_items`**
   - `orders`: `id` (PK), `user_id` (FK → `users`), `booking_id` (nullable FK → `bookings`), `total_price_paise` (`INTEGER`), `total_nutrients_snapshot` (`JSONB`), `created_at`.
   - `order_items`: `id` (PK), `order_id` (FK → `orders`), `dish_id` (nullable FK → `dishes`, `ON DELETE SET NULL`), `quantity` (`SMALLINT`), `snapshot` (`JSONB NOT NULL`).
   - **`snapshot` payload:**
     ```json
     {
       "dish_name": "Paneer Bhurji Bowl",
       "portion": "half",
       "removed_ingredients": ["Butter"],
       "unit_price_paise": 10800,
       "nutrients_estimated": {
         "calories": 245.0,
         "protein_g": 16.5,
         "carbs_g": 9.0,
         "fat_g": 15.2,
         "fiber_g": 2.1
       },
       "verified_allergens": ["dairy"]
     }
     ```
   - Editing or deleting a dish/recipe later never mutates historical orders.

---

## 4. Stage-by-Stage Logic

### Stage 1: Recipe Nutrition & Meal Builder

#### Derived Dish Attributes (`services/nutrition.py`)
- Dish nutrients = $\sum_{i \in \text{active recipe items}} \frac{\text{quantity}_i}{100} \times \text{nutrients}_i$.
- Dish diet compatibility (`is_veg`, `is_vegan`, `is_jain`, `is_gluten_free`) = logical `AND` across active ingredients.
- Dish allergens = union of `allergens` across active ingredients; `allergen_verified` = logical `AND` of `allergen_verified` across active ingredients (any unverified ingredient marks the dish unverified and blocks strict allergen filtering).

#### Combination Generation & Scoring (`services/builder.py`)
- Candidate pool: active dishes passing per-dish hard rules (diet + verified allergen-free).
- Valid meals: all 1-, 2-, and 3-dish combinations (`itertools.combinations`) with **at most one dish per role** (`main`, `side`, `drink`) unless multi-side is toggled; total price $\le$ `budget_paise`.
  - *Ceiling note:* For 30 dishes, total combinations $\le \binom{30}{1} + \binom{30}{2} + \binom{30}{3} = 4,525$, evaluating in <10 ms in pure Python without an external solver (`# ponytail: O(n^3) exhaustive scan; swap to MILP if active menu > 100 dishes`).
- **Hard rules (never violated in returned valid suggestions):**
  1. Diet flag (`veg`, `vegan`, `jain`, `gluten_free`)
  2. Excluded allergens (dish must have `allergen_verified = true` and zero overlap with excluded allergens)
  3. Total meal price $\le$ `budget_paise`
- **Soft preferences (weighted additive score in $[0, 100]$):**
  - `min_protein_g` / `high_protein`: reward protein density ($\text{g protein} / 100\text{ kcal}$) and meeting target grams.
  - `max_calories` / `lighter`: penalize overshoot linearly; reward staying within target window (avoiding trivially tiny 1-drink "meals" via a minimum satiety floor of ~250 kcal when a main is available).
  - `spice_preference` (`mild | medium | spicy`): +points for matching spice level.
  - Role completeness bonus: `main + side/drink` nudged slightly above single side/drink if macros and budget fit.
- **Reason generation:** Every suggestion outputs deterministic human-readable bullets derived directly from the score terms (e.g., *"42g protein (beats your 35g target)"*, *"₹165 total (₹35 under budget)"*, *"Jain & verified peanut-free"*).
- **"Nothing fits" fallback:**
  - Hard dietary & allergen rules are **never** relaxed for safety.
  - If 0 combos pass budget or soft macro targets, find the closest hard-rule-safe combo and report the exact gap (e.g., *"No Jain meal under ₹80 hits 35g protein. Closest: Soya Chunks Pulao + Chaas — ₹110 (₹30 over budget), 33g protein"*).

---

### Stage 2: Customisation & Restaurant Menu Editor

#### Customisation Formula
Given base dish price $P_{\text{base}}$, removed removable ingredients $R \subseteq \text{recipe}$, and portion $p \in \{\text{full}, \text{half}\}$:
1. Recompute active ingredients $I' = I \setminus R$.
2. Adjusted full price: $P' = \max(0,\; P_{\text{base}} - \sum_{r \in R} \Delta P_r)$.
3. Portion multipliers:
   - `full`: nutrients $\times 1.0$, price $= P'$
   - `half` (when `allow_half_portion` is true): nutrients $\times 0.5$, price $= \text{round}(0.6 \times P')$
4. Live preview endpoint (`POST /api/menu/dishes/{id}/calculate`) and shared pure math guarantee UI preview and checkout snapshot match to the paisa and tenth of a gram.

#### Restaurant Menu Editor (Admin role)
- CRUD ingredients (nutrients per 100g/ml, diet flags, allergen list, `allergen_verified` checkbox).
- CRUD dishes and attach recipe items (`ingredient_id`, `quantity`, `is_removable`).
- Live computed nutrition & allergen summary shown in the editor before saving.

---

### Stage 3: Floor-Plan Table Booking

- **Configuration:** Slot interval = `30 min` (e.g., 12:00, 12:30, 13:00), configurable dining duration = default `60 min` (or `90 min`).
- **Floor Plan UI (`FloorPlanCanvas.tsx`):** Native SVG viewBox (`800 × 500`).
  - **Admin mode:** Pointer-drag tables to update `(x, y)` coordinates, edit capacity/dimensions, save layout via `PUT /api/bookings/tables/layout`.
  - **Diner mode:** Pick date, start time, duration, and party size → tables render colour-coded (`available & fits party`, `too small`, `booked`). Click an available table to reserve, optionally attaching the current cart/meal as a pre-order in the same DB transaction.
- **Concurrency Handling:**
  - `POST /api/bookings` inserts `slot_range = tstzrange(start_time, start_time + duration, '[)')`.
  - If two concurrent requests target overlapping slots on the same `table_id`, PostgreSQL immediately raises `IntegrityError` (`ExclusionViolation`, SQLSTATE `23P01`) on the second commit; FastAPI catches it and returns `409 Conflict` with *"Table was just booked for an overlapping time slot."*

---

### Stage 4: Order History & Rule-Based Recommendations

- **Order History:** Lists past orders from immutable `order_items.snapshot` data, plus rolling 7-order macro & spend averages.
- **Rule-Based Recommendation Engine (`services/recommend.py`):**
  1. Filter candidate dishes by user's saved hard rules (diet + verified allergens + typical per-dish budget).
  2. Score each candidate:
     $$\text{Score}(d) = 0.40 \cdot \text{RepeatAffinity}(d) + 0.40 \cdot \text{MacroGapFit}(d) + 0.20 \cdot \text{PopularityNorm}(d)$$
     - `RepeatAffinity`: frequency decay boost for dishes ordered before (capped so new dishes still surface).
     - `MacroGapFit`: compares user's recent average order macros against their saved preference (e.g., if recent meals averaged low protein or fiber, boosts high-protein/high-fiber dishes).
     - `PopularityNorm`: global order count normalized to $[0, 1]$ (cold-start fallback for new users).
  3. Each recommended dish includes a reason tag (*"Ordered 3× before"*, *"Boosts protein above your recent 18g avg"*).
- **Baseline Comparison (`/api/recommendations/compare` & UI toggle):**
  - Side-by-side view comparing **Top-5 Rule-Based** vs **Top-5 Popular Dishes** (raw global order counts), displaying hard-rule violation count (always `0` for Rule-Based vs potentially `>0` for naive Popular) and goal-fit score.

---

## 5. API Surface Summary

| Method & Path | Auth | Purpose |
| --- | --- | --- |
| `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PATCH /api/auth/preferences` | Public / User | Auth & saved dietary/macro profile |
| `GET /api/menu/dishes` | Public | Active dishes with derived estimated nutrients & verified allergens |
| `POST /api/menu/dishes/{id}/calculate` | Public | Recalculate nutrients & price for portion + removed ingredients |
| `POST /api/admin/ingredients`, `PUT /api/admin/ingredients/{id}` | Admin | Manage ingredient nutrition & verified allergens |
| `POST /api/admin/dishes`, `PUT /api/admin/dishes/{id}` | Admin | Manage dishes & recipe items |
| `POST /api/builder/suggest` | Public | Return ranked 1–3 dish meal suggestions + reasons (or closest gap analysis) |
| `GET /api/bookings/tables` | Public | Floor-plan coordinates + availability for `(start, duration, party_size)` |
| `PUT /api/admin/tables/layout` | Admin | Save dragged table coordinates/capacities |
| `POST /api/bookings` | Diner | Create concurrency-safe booking (+ optional pre-order) |
| `POST /api/bookings/{id}/cancel` | Diner/Admin | Cancel booking (frees `EXCLUDE` constraint via `WHERE status = 'confirmed'`) |
| `POST /api/orders`, `GET /api/orders` | Diner | Place order (writes JSONB snapshots) & view order history |
| `GET /api/recommendations/compare` | Diner | Side-by-side personalised rule-based picks vs global popular baseline |

---

## 6. Verification & Phased Build Checklist

### Automated Verification (`pytest`)
- [ ] **Hard-rule invariant suite:** Randomized combinations of diet flags, excluded allergens (including unverified ingredients), and budgets assert `0` returned suggestions ever break a hard rule.
- [ ] **"Nothing fits" explanation test:** Impossible constraints return empty valid list + accurate closest-option delta.
- [ ] **Customisation & snapshot immutability test:** Place order with half portion + removed ingredient → mutate underlying ingredient calories & dish price → verify `GET /api/orders` returns original snapshot unchanged.
- [ ] **Concurrent booking torture test:** Spawn 10 parallel threads firing simultaneous overlapping bookings against the same `table_id` in PostgreSQL → assert **exactly 1** returns `201 Created` and **9** return `409 Conflict`.
- [ ] **Recommendation comparison test:** Seed user history + dietary rule → verify rule-based list achieves 100% hard-rule compliance and higher target macro alignment than global popular list.

### Implementation Phases
1. **Phase 1 — Foundation & Stage 1:** Docker Compose Postgres, SQLAlchemy models + Alembic migration (with `btree_gist`), synthetic ~30-dish Indian canteen seed, `/api/menu/dishes`, `/api/builder/suggest`, React menu + meal builder UI, Stage 1 invariant tests.
2. **Phase 2 — Stage 2 Customisation & Admin Editor:** Customisation calculator, `orders`/`order_items` JSONB snapshots, admin ingredient/recipe editor UI, customisation modal, snapshot immutability tests.
3. **Phase 3 — Stage 3 Floor-Plan Booking:** `dining_tables` + `bookings` endpoints, SVG drag-to-arrange (admin) & click-to-book (diner) canvas, optional pre-order link, multi-threaded concurrency test.
4. **Phase 4 — Stage 4 History & Recommendations:** Auth profile preferences, order history macro summary, rule-based recommender + side-by-side Popular comparison UI & evaluation tests.

