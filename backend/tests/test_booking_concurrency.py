from concurrent.futures import ThreadPoolExecutor
import threading

from fastapi.testclient import TestClient

from app.main import app


def _login(client, email: str, password: str) -> dict[str, str]:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_ten_concurrent_overlapping_bookings_allow_exactly_one(client):
    hdr = _login(client, "diner@demo.local", "diner123")
    tables = client.get("/api/bookings/tables").json()
    table_id = next(t["id"] for t in tables if t["capacity"] >= 4)

    barrier = threading.Barrier(10)

    def attempt(idx: int) -> int:
        # Each thread creates its own TestClient -> own FastAPI request & Postgres connection
        with TestClient(app) as tc:
            barrier.wait()
            # Overlapping times: 13:00-14:00 and 13:30-14:30 IST
            start = "2026-12-25T13:00:00+05:30" if idx % 2 == 0 else "2026-12-25T13:30:00+05:30"
            r = tc.post(
                "/api/bookings",
                headers=hdr,
                json={
                    "table_id": table_id,
                    "start_time": start,
                    "duration_minutes": 60,
                    "party_size": 4,
                },
            )
            return r.status_code

    with ThreadPoolExecutor(max_workers=10) as pool:
        statuses = list(pool.map(attempt, range(10)))

    assert statuses.count(201) == 1
    assert statuses.count(409) == 9


def test_adjacent_slots_do_not_conflict_and_cancel_frees_slot(client):
    hdr = _login(client, "diner@demo.local", "diner123")
    tables = client.get("/api/bookings/tables").json()
    table_id = tables[0]["id"]

    # 12:00-13:00 IST
    r1 = client.post(
        "/api/bookings",
        headers=hdr,
        json={
            "table_id": table_id,
            "start_time": "2026-12-25T12:00:00+05:30",
            "duration_minutes": 60,
            "party_size": 2,
        },
    )
    assert r1.status_code == 201
    booking_id = r1.json()["id"]

    # Adjacent 13:00-14:00 IST -> [) range must NOT conflict
    r2 = client.post(
        "/api/bookings",
        headers=hdr,
        json={
            "table_id": table_id,
            "start_time": "2026-12-25T13:00:00+05:30",
            "duration_minutes": 60,
            "party_size": 2,
        },
    )
    assert r2.status_code == 201

    # Cancel first booking -> re-booking 12:00-13:00 must succeed
    cancel = client.post(f"/api/bookings/{booking_id}/cancel", headers=hdr)
    assert cancel.status_code == 200
    assert cancel.json()["status"] == "cancelled"

    r3 = client.post(
        "/api/bookings",
        headers=hdr,
        json={
            "table_id": table_id,
            "start_time": "2026-12-25T12:00:00+05:30",
            "duration_minutes": 60,
            "party_size": 2,
        },
    )
    assert r3.status_code == 201

