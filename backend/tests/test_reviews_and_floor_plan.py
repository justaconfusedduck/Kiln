def _login(client, email: str, password: str) -> dict[str, str]:
    r = client.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_only_ordered_dishes_and_restaurants_can_be_rated_and_kept_separate(client):
    # priya@demo.local has NOT ordered from Protein Thali House -> 403 on both restaurant & dish
    priya = _login(client, "priya@demo.local", "diner123")
    restros = client.get("/api/restaurants").json()
    thali = next(r for r in restros if r["slug"] == "protein-thali")
    thali_dishes = client.get("/api/menu/dishes", params={"restaurant_id": thali["id"]}).json()
    rajma = next(d for d in thali_dishes if d["name"] == "Rajma Chawal")

    assert (
        client.post(
            f"/api/restaurants/{thali['id']}/reviews",
            headers=priya,
            json={"rating": 5, "comment": "Never ordered"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/dishes/{rajma['id']}/reviews",
            headers=priya,
            json={"rating": 5, "comment": "Never ordered"},
        ).status_code
        == 403
    )

    # Once Priya orders Rajma Chawal from Protein Thali House, she can rate both separately
    order = client.post(
        "/api/orders",
        headers=priya,
        json={"items": [{"dish_id": rajma["id"], "quantity": 1, "portion": "full", "removed_ingredient_ids": []}]},
    )
    assert order.status_code == 201

    before_r = client.get(f"/api/restaurants/{thali['id']}/reviews").json()
    before_d = client.get(f"/api/dishes/{rajma['id']}/reviews").json()

    post_d = client.post(
        f"/api/dishes/{rajma['id']}/reviews",
        headers=priya,
        json={"rating": 3, "comment": "Decent comfort food"},
    )
    assert post_d.status_code == 200
    assert post_d.json()["count"] == before_d["count"] + 1
    assert client.get(f"/api/restaurants/{thali['id']}/reviews").json()["count"] == before_r["count"]

    post_r = client.post(
        f"/api/restaurants/{thali['id']}/reviews",
        headers=priya,
        json={"rating": 5, "comment": "Clean patio seating"},
    )
    assert post_r.status_code == 200
    assert post_r.json()["count"] == before_r["count"] + 1
    assert client.get(f"/api/dishes/{rajma['id']}/reviews").json()["count"] == before_d["count"] + 1


def test_admin_can_add_resize_remove_tables_and_save_floor_plan_elements(client):
    admin = _login(client, "admin@demo.local", "admin123")
    restros = client.get("/api/restaurants").json()
    thali = next(r for r in restros if r["slug"] == "protein-thali")
    tables = client.get("/api/bookings/tables", params={"restaurant_id": thali["id"]}).json()
    assert len(tables) == 8

    updated_payload = [
        {
            "id": t["id"],
            "label": t["label"],
            "capacity": 10 if i == 0 else t["capacity"],
            "x": t["x"],
            "y": t["y"],
            "width": t["width"],
            "height": t["height"],
        }
        for i, t in enumerate(tables[:-1])
    ]
    updated_payload.append(
        {"id": None, "label": "T9", "capacity": 4, "x": 650, "y": 360, "width": 100, "height": 65}
    )

    elements = [
        {"id": "z-1", "kind": "under_roof", "label": "Indoor Hall", "x": 10, "y": 30, "width": 400, "height": 400},
        {"id": "z-2", "kind": "open_roof", "label": "Open Rooftop", "x": 420, "y": 30, "width": 360, "height": 400},
        {"id": "w-1", "kind": "window", "label": "Window", "x": 100, "y": 24, "width": 140, "height": 12},
        {"id": "d-1", "kind": "door", "label": "Entrance Door", "x": 200, "y": 424, "width": 90, "height": 14},
    ]

    res = client.put(
        "/api/admin/tables/layout",
        headers=admin,
        json={"tables": updated_payload, "floor_plan_elements": elements},
    )
    assert res.status_code == 200
    saved_tables = res.json()
    assert len(saved_tables) == 8
    assert any(t["label"] == "T9" and t["capacity"] == 4 for t in saved_tables)
    assert next(t for t in saved_tables if t["id"] == tables[0]["id"])["capacity"] == 10

    refreshed = next(r for r in client.get("/api/restaurants").json() if r["id"] == thali["id"])
    assert len(refreshed["floor_plan_elements"]) == 4
