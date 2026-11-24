# Build Plan for AI Agent — Nutrition-Based Restaurant App

You are building the project specified in [DESIGN.md](./DESIGN.md). Read it fully before writing any code. `DESIGN.md` is the source of truth; this file tells you **how** to build it and resolves the few gaps/conflicts in it.

---

## 0. Hard Rules (non-negotiable)

1. **Stay inside `/p2/Projektz/Restro_booking`.** Do not create, edit, or delete any file outside this directory. No global installs (`npm -g`, `pip install --user`, `sudo`), no edits to `~/.bashrc`, system config, or other projects. Virtualenvs (`backend/.venv`) and `node_modules` live inside the repo.
2. **Do not modify** `Nutrition-Based Restaurant App Project Plan.md` or `DESIGN.md`. If you find a real conflict not covered in §1 below, stop and ask.
3. **Stick to the locked stack:** FastAPI (sync handlers) · SQLAlchemy 2.0 + psycopg v3 · Alembic · PostgreSQL 16 via Docker Compose · PyJWT + `hashlib.scrypt` · React + Vite + TypeScript + Tailwind + Lucide · pytest. **No other dependencies** without asking (no react-router, no redux, no drag-drop lib, no date-picker lib, no UI kit, no Celery/Redis, no async SQLAlchemy, no microservices).
4. **Safety invariants are sacred:**
   - Hard rules (diet, verified allergens, budget) are never violated in any returned suggestion.
   - Allergens come only from `allergen_verified` data; never infer them.
   - Every nutrient value shown in API/UI is labelled as an estimate (`nutrients_estimated` key / "est." label).
   - Money is integer paise everywhere. No floats for money.
5. **Ponytail mode:** simplest code that works. No speculative abstractions, no base classes with one child, no config for values that never change, fewest files possible (follow the layout in `DESIGN.md` §2 — do not add extra layers like `repositories/` or `crud/`). Mark deliberate shortcuts with a `# ponytail:` comment naming the ceiling.
6. **Each phase ends green:** all tests pass, app runs, then move on. Never skip a phase's tests.
7. Network use is only for installing the dependencies listed above and pulling the `postgres:16` image.

---

## 1. Resolutions to DESIGN.md Gaps (follow these)

| Gap in DESIGN.md | Decision |
| --- | --- |
| Layout endpoint appears as both `PUT /api/bookings/tables/layout` and `PUT /api/admin/tables/layout` | Use **`PUT /api/admin/tables/layout`**. All admin routes live under `/api/admin/*`. |
| "multi-side toggle" in builder | **Skip it.** Strictly at most one dish per role (max 3 dishes). |
| Frontend routing | No router library. `App.tsx` holds a `page` state and renders one of the 4 pages via a top nav. |
| Timezone | Store `TIMESTAMPTZ`; app/business timezone `Asia/Kolkata`. Booking hours 11:00–22:00, 30-min slots, duration 60 or 90 min. |
| Ingredient units | Nutrients are per 100 of `unit` (g/ml). For `piece`, treat `per_100_unit_nutrients` as per 100 pieces — keep seed data in g/ml to avoid it. |
| Admin user | `seed.py` creates `admin@demo.local` / `admin123` and `diner@demo.local` / `diner123` (demo only; document in README). |
| Seed tables | 8 dining tables (capacities 2/2/4/4/4/6/6/8) at sensible SVG coordinates. |
| Seed orders | Seed ~40 historical orders across 3 demo diners so Stage 4 popular/history views are non-empty. |
| Test DB | Tests run against a separate `restro_test` database on the same Compose Postgres (created by a Compose init script). Concurrency test **must** use real Postgres, not SQLite. |
| JWT | HS256, secret from env `JWT_SECRET`, 24h expiry, `Authorization: Bearer`. Guests may call public endpoints. |
| Python version | Use `uv` to manage `backend/.venv`; require Python ≥ 3.12. |

---

## 2. Environment (already available on the machine)

Python 3.14, `uv` 0.14, Node 26 / npm 12, Docker 29 + Compose v5. `psql` is **not** installed — use `docker compose exec db psql ...` if you need a shell.

Env vars (put defaults in `backend/.env.example`, read via `app/config.py` using `os.environ` — no settings library):
```
DATABASE_URL=postgresql+psycopg://restro:restro@localhost:5432/restro
TEST_DATABASE_URL=postgresql+psycopg://restro:restro@localhost:5432/restro_test
JWT_SECRET=dev-secret-change-me
```

---

## 3. Phases

### Phase 1 — Foundation + Stage 1 (Meal Builder)
1. `docker-compose.yml`: `postgres:16` service `db`, port 5432, named volume, init SQL that creates `restro_test`.
2. Backend skeleton per `DESIGN.md` §2: `main.py` (CORS for `http://localhost:5173`), `config.py`, `db.py` (`get_db` dependency, one session per request), `models.py` (**all** tables from §3, including bookings/orders, so there is one initial migration), `schemas.py`, `auth.py`.
3. Alembic initial migration: all tables + `CREATE EXTENSION btree_gist` + the `EXCLUDE` constraint exactly as in §3.1.
4. `seed.py`: ~30 synthetic Indian canteen dishes (mix of mains/sides/drinks; veg, vegan, jain, gluten-free, non-veg; realistic allergens; a couple of ingredients with `allergen_verified=false` to exercise the safety path), plus users, tables, historical orders (§1). Idempotent: re-running wipes and reseeds.
5. `services/nutrition.py`: pure functions for dish nutrients, diet flags, allergens, `allergen_verified` (formulas in §4 Stage 1).
6. `services/builder.py`: exhaustive combos, hard filter, weighted score, reason strings, "nothing fits" closest-gap explanation. Pure functions taking plain data — no DB access inside.
7. Routers: `auth.py` (register/login/me/preferences), `menu.py` (`GET /api/menu/dishes`), `builder.py` (`POST /api/builder/suggest`).
8. Frontend: Vite React TS + Tailwind; `api.ts` (fetch wrapper with token); `MenuAndBuilder.tsx` + `MealBuilderForm.tsx` showing dishes with "est." nutrients, hard-rule inputs, preference inputs, ranked suggestions with reasons, and the gap message when nothing fits. Simple login form in the nav.
9. Tests: `test_builder_invariants.py` (randomized rules × budgets, assert zero violations; unverified-allergen dish never returned when that allergen is excluded; impossible constraints → empty list + correct gap).

**Done when:** `docker compose up -d`, migrate, seed, `pytest` green, UI suggests meals from the seeded menu.

### Phase 2 — Stage 2 (Customisation, Orders, Admin Editor)
1. Customisation math in `services/nutrition.py` (§4 Stage 2 formula; half = 0.5× nutrients, `round(0.6 × P')` price; reject half when `allow_half_portion=false`; reject removing non-removable ingredients with 422).
2. `POST /api/menu/dishes/{id}/calculate` and `POST /api/orders` both call the **same** function.
3. `POST /api/orders` writes `order_items.snapshot` JSONB (shape in §3.1); `GET /api/orders` reads only snapshots.
4. Admin routes: ingredient & dish/recipe CRUD under `/api/admin/*`, guarded by `admin` role.
5. Frontend: `DishCustomiserModal.tsx` (portion toggle, removable-ingredient checkboxes, live price/nutrients via calculate endpoint), simple cart + checkout, `AdminDashboard.tsx` with ingredient and dish/recipe editors and live computed summary.
6. Tests: `test_customisation_and_snapshots.py` (math correctness; preview == checkout; mutate ingredient & price after order → history unchanged).

### Phase 3 — Stage 3 (Floor-Plan Booking)
1. `GET /api/bookings/tables?start=&duration=&party_size=` returns tables with coordinates + status (`available` / `too_small` / `booked`).
2. `PUT /api/admin/tables/layout` saves positions/capacities.
3. `POST /api/bookings` inserts with `tstzrange(start, start+duration, '[)')`; validate slot alignment, opening hours, `party_size <= capacity`; optional pre-order items created in the **same transaction**. Catch exclusion violation (SQLSTATE `23P01`) → `409`.
4. `POST /api/bookings/{id}/cancel` (owner or admin) sets `status='cancelled'`.
5. Frontend: `FloorPlanCanvas.tsx` — native SVG + pointer events. Admin: drag tables, save. Diner: date/time/duration/party inputs (native `<input type="date">` / `<select>`), colour-coded tables, click to book, optional "attach current cart".
6. Tests: `test_booking_concurrency.py` — 10 threads, each with its own DB connection/session (or `TestClient` calls), overlapping slot on the same table → exactly 1 success, 9 × 409. Also: cancelled booking frees the slot; adjacent `[)` slots don't conflict.

### Phase 4 — Stage 4 (History + Recommendations)
1. `services/recommend.py`: score per §4 Stage 4 (0.40 repeat + 0.40 macro-gap + 0.20 popularity) after hard-rule filtering from `users.saved_preferences`; reason tag per dish; cold-start falls back to popularity within hard rules.
2. `GET /api/recommendations/compare` → `{ rule_based: top5, popular: top5 }` each with hard-rule violation count and goal-fit score.
3. Frontend: `OrderHistory.tsx` (snapshot list + rolling 7-order macro/spend averages) and `RecommendationCompare.tsx` side-by-side.
4. Tests: `test_recommendations.py` — rule-based list has 0 violations and goal-fit ≥ popular for a seeded user whose diet excludes popular dishes.

### Phase 5 — Wrap-up
1. `README.md` (only this one doc): prerequisites, `docker compose up -d`, backend setup (`uv sync`, `alembic upgrade head`, `python -m app.seed`, `uvicorn app.main:app --reload`), frontend (`npm install`, `npm run dev`), `pytest`, demo credentials, and the "nutrients are estimates / allergens restaurant-verified" disclaimer.
2. `.gitignore` for `.venv`, `node_modules`, `.env`, `__pycache__`, `dist`.
3. Final check: fresh `docker compose down -v` → full setup from README works → all tests pass → `npm run build` succeeds with no TS errors.

---

## 4. Reporting

After each phase, report in ≤ 5 lines: what was built, test results, any `# ponytail:` shortcuts taken, and any deviation from `DESIGN.md` (there should be none beyond §1).

