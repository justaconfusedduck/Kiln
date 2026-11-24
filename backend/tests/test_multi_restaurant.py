def _login(client, email: str, password: str) -> dict[str, str]:
    r = client.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_list_restaurants_and_cross_restaurant_dish_search(client):
    restros = client.get("/api/restaurants").json()
    assert len(restros) == 6
    assert sum(r["dish_count"] for r in restros) >= 55

    # Cross-restaurant search for "paneer" hits multiple restaurants
    matches = client.get("/api/menu/dishes", params={"q": "paneer"}).json()
    assert len(matches) >= 3
    assert len({d["restaurant_id"] for d in matches}) >= 3

    # Restaurant-scoped menu returns only that restaurant's dishes
    r0 = restros[0]
    scoped = client.get("/api/menu/dishes", params={"restaurant_id": r0["id"]}).json()
    assert len(scoped) == r0["dish_count"]
    assert all(d["restaurant_id"] == r0["id"] for d in scoped)


def test_builder_ranks_restaurants_and_never_mixes_kitchens(client):
    menu = client.get("/api/menu/dishes").json()
    dish_by_id = {d["id"]: d for d in menu}

    res = client.post(
        "/api/builder/suggest",
        json={
            "diet": "jain",
            "excluded_allergens": [],
            "budget_paise": 22000,
            "min_protein_g": 25.0,
            "high_protein": True,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert len(body["recommended_restaurants"]) >= 1
    assert len(body["suggestions"]) >= 1

    # Every suggested meal must come from a single restaurant
    for s in body["suggestions"]:
        restro_ids = {dish_by_id[d["id"]]["restaurant_id"] for d in s["dishes"]}
        assert restro_ids == {s["restaurant_id"]}


def test_admin_isolation_and_cross_restaurant_order_rejected(client):
    jain_admin = _login(client, "admin.jain@demo.local", "admin123")
    diner = _login(client, "diner@demo.local", "diner123")

    restros = client.get("/api/restaurants").json()
    thali = next(r for r in restros if r["slug"] == "protein-thali")
    jain = next(r for r in restros if r["slug"] == "sattvik-jain")

    # Jain admin only sees Sattvik Jain dishes
    jain_dishes = client.get("/api/admin/dishes", headers=jain_admin).json()
    assert all(d["restaurant_id"] == jain["id"] for d in jain_dishes)

    # Jain admin cannot edit a Protein Thali House dish
    thali_dishes = client.get("/api/menu/dishes", params={"restaurant_id": thali["id"]}).json()
    target = thali_dishes[0]
    resp = client.put(
        f"/api/admin/dishes/{target['id']}",
        headers=jain_admin,
        json={
            "name": target["name"],
            "description": "hacked",
            "role": target["role"],
            "base_price_paise": 100,
            "portion_label": target["portion_label"],
            "allow_half_portion": True,
            "spice_level": 1,
            "is_active": True,
            "recipe_items": [
                {"ingredient_id": ri["ingredient_id"], "quantity": ri["quantity"], "is_removable": False}
                for ri in target["recipe_items"]
            ],
        },
    )
    assert resp.status_code == 403

    # Order mixing dishes from 2 different restaurants is rejected with 422
    bad_order = client.post(
        "/api/orders",
        headers=diner,
        json={
            "items": [
                {"dish_id": thali_dishes[0]["id"], "quantity": 1, "portion": "full", "removed_ingredient_ids": []},
                {"dish_id": jain_dishes[0]["id"], "quantity": 1, "portion": "full", "removed_ingredient_ids": []},
            ]
        },
    )
    assert bad_order.status_code == 422

