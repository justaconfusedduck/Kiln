# Nutrition-Based Restaurant App (`NutriCanteen`)

Recipe-derived nutrition, explainable meal builder, customisation with immutable order snapshots, concurrency-safe floor-plan table booking, and rule-based recommendations.

> **Disclaimer:** All nutrient values are **estimates** calculated from ingredient recipes. Allergen exclusions rely strictly on **restaurant-verified** flags — unverified ingredients are never guessed and are blocked whenever allergen filters are active.

---

## Prerequisites

- Python ≥ 3.12 and `uv`
- Node.js ≥ 20 and `npm`
- Docker + Docker Compose (PostgreSQL 16)

---

## Quick Start

### 1. Start PostgreSQL
```bash
docker compose up -d --wait
```
This starts PostgreSQL 16 on `localhost:5432` and creates both `restro` and `restro_test`.

### 2. Backend (FastAPI)
```bash
cd backend
cp .env.example .env   # optional; defaults match docker-compose.yml
uv sync
uv run alembic upgrade head
uv run python -m app.seed
uv run uvicorn app.main:app --reload
```
API runs at `http://localhost:8000` (interactive OpenAPI docs at `http://localhost:8000/docs`).

### 3. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
UI runs at `http://localhost:5173`.

---

## Demo Credentials (Seeded)

| Role | Email | Password | Profile |
| --- | --- | --- | --- |
| Diner | `diner@demo.local` | `diner123` | Veg, nut-free, 30g min protein, ₹200 budget |
| Diner | `priya@demo.local` | `diner123` | Jain, 22g min protein, ₹180 budget |
| Diner | `rohan@demo.local` | `diner123` | Any diet, 35g min protein |
| Admin (Protein Thali House) | `admin@demo.local` | `admin123` | Menu/recipe & floor-plan editor for Protein Thali House |
| Admin (Sattvik Jain Kitchen) | `admin.jain@demo.local` | `admin123` | Menu/recipe & floor-plan editor for Sattvik Jain Kitchen |
| Admin (Dakshin & Millet Cafe) | `admin.dakshin@demo.local` | `admin123` | Menu/recipe & floor-plan editor for Dakshin & Millet Cafe |

---

## Running Tests

Tests run against real PostgreSQL (`restro_test`), including the 10-thread concurrent booking exclusion test:
```bash
cd backend
uv run pytest -v
```

Frontend typecheck & production build:
```bash
cd frontend
npm run build
```

