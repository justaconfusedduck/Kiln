def _auth_header(client, email: str, password: str) -> dict[str, str]:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_customisation_math_and_validation(client):
    menu = client.get("/api/menu/dishes").json()
    paneer_bowl = next(d for d in menu if d["name"] == "Paneer Bhurji Bowl")
    butter = next(ri for ri in paneer_bowl["recipe_items"] if ri["ingredient_name"] == "Butter")
    paneer = next(ri for ri in paneer_bowl["recipe_items"] if ri["ingredient_name"] == "Paneer")

    # Full without butter, then half without butter
    res_full = client.post(
        f"/api/menu/dishes/{paneer_bowl['id']}/calculate",
        json={"portion": "full", "removed_ingredient_ids": [butter["ingredient_id"]]},
    )
    assert res_full.status_code == 200
    full_data = res_full.json()
    expected_full_price = paneer_bowl["base_price_paise"] - butter["default_price_delta_paise"]
    assert full_data["unit_price_paise"] == expected_full_price
    assert full_data["nutrients_estimated"]["calories"] < paneer_bowl["nutrients_estimated"]["calories"]

    res_half = client.post(
        f"/api/menu/dishes/{paneer_bowl['id']}/calculate",
        json={"portion": "half", "removed_ingredient_ids": [butter["ingredient_id"]]},
    )
    assert res_half.status_code == 200
    half_data = res_half.json()
    assert half_data["unit_price_paise"] == round(0.6 * expected_full_price)
    assert abs(half_data["nutrients_estimated"]["calories"] - round(full_data["nutrients_estimated"]["calories"] * 0.5, 1)) <= 0.1

    # Non-removable ingredient rejected with 422
    bad_rem = client.post(
        f"/api/menu/dishes/{paneer_bowl['id']}/calculate",
        json={"portion": "full", "removed_ingredient_ids": [paneer["ingredient_id"]]},
    )
    assert bad_rem.status_code == 422

    # Half portion rejected when allow_half_portion=False
    chaas = next(d for d in menu if not d["allow_half_portion"])
    bad_half = client.post(
        f"/api/menu/dishes/{chaas['id']}/calculate",
        json={"portion": "half", "removed_ingredient_ids": []},
    )
    assert bad_half.status_code == 422


def test_order_snapshot_matches_preview_and_is_immutable(client):
    diner_hdr = _auth_header(client, "diner@demo.local", "diner123")
    admin_hdr = _auth_header(client, "admin@demo.local", "admin123")

    menu = client.get("/api/menu/dishes").json()
    dish = next(d for d in menu if d["name"] == "Paneer Bhurji Bowl")
    butter = next(ri for ri in dish["recipe_items"] if ri["ingredient_name"] == "Butter")

    preview = client.post(
        f"/api/menu/dishes/{dish['id']}/calculate",
        json={"portion": "half", "removed_ingredient_ids": [butter["ingredient_id"]]},
    ).json()

    order_res = client.post(
        "/api/orders",
        headers=diner_hdr,
        json={
            "items": [
                {
                    "dish_id": dish["id"],
                    "quantity": 1,
                    "portion": "half",
                    "removed_ingredient_ids": [butter["ingredient_id"]],
                }
            ]
        },
    )
    assert order_res.status_code == 201
    order = order_res.json()
    snap = order["items"][0]["snapshot"]
    assert snap["unit_price_paise"] == preview["unit_price_paise"]
    assert snap["nutrients_estimated"] == preview["nutrients_estimated"]
    assert snap["removed_ingredients"] == ["Butter"]

    # Admin mutates Paneer calories & Dish price dramatically
    ings = client.get("/api/admin/ingredients", headers=admin_hdr).json()
    paneer_ing = next(i for i in ings if i["name"] == "Paneer")
    paneer_ing["per_100_unit_nutrients"]["calories"] = 999.0
    upd_ing = client.put(
        f"/api/admin/ingredients/{paneer_ing['id']}", headers=admin_hdr, json=paneer_ing
    )
    assert upd_ing.status_code == 200

    upd_dish = client.put(
        f"/api/admin/dishes/{dish['id']}",
        headers=admin_hdr,
        json={
            "name": "Paneer Bhurji Bowl Renamed",
            "description": dish["description"],
            "role": dish["role"],
            "base_price_paise": 99900,
            "portion_label": dish["portion_label"],
            "allow_half_portion": True,
            "spice_level": dish["spice_level"],
            "is_active": True,
            "recipe_items": [
                {
                    "ingredient_id": ri["ingredient_id"],
                    "quantity": ri["quantity"],
                    "is_removable": ri["is_removable"],
                }
                for ri in dish["recipe_items"]
            ],
        },
    )
    assert upd_dish.status_code == 200

    # Historical order snapshot must remain completely unchanged
    history = client.get("/api/orders", headers=diner_hdr).json()
    saved = next(o for o in history if o["id"] == order["id"])
    assert saved["total_price_paise"] == preview["unit_price_paise"]
    assert saved["items"][0]["snapshot"]["dish_name"] == "Paneer Bhurji Bowl"
    assert saved["items"][0]["snapshot"]["nutrients_estimated"] == preview["nutrients_estimated"]

