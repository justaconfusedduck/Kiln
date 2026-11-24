import random


def test_hard_rule_invariants_across_randomized_queries(client):
    menu = client.get("/api/menu/dishes").json()
    dish_by_id = {d["id"]: d for d in menu}
    assert len(menu) >= 30

    rng = random.Random(12345)
    diets = ["any", "veg", "vegan", "jain", "gluten_free"]
    allergens_pool = ["dairy", "nuts", "soy", "gluten", "egg"]
    spices = [None, "mild", "medium", "spicy"]

    for _ in range(60):
        diet = rng.choice(diets)
        excluded = rng.sample(allergens_pool, k=rng.randint(0, 2))
        budget = rng.choice([8000, 12000, 18000, 25000, 35000])
        payload = {
            "diet": diet,
            "excluded_allergens": excluded,
            "budget_paise": budget,
            "min_protein_g": rng.choice([None, 20.0, 35.0]),
            "max_calories": rng.choice([None, 500.0, 800.0]),
            "spice_preference": rng.choice(spices),
        }
        res = client.post("/api/builder/suggest", json=payload)
        assert res.status_code == 200
        body = res.json()

        for suggestion in body["suggestions"]:
            # Hard rule 1: Budget never exceeded
            assert suggestion["total_price_paise"] <= budget
            # Valid meal: 1-3 dishes, no duplicate roles
            roles = [d["role"] for d in suggestion["dishes"]]
            assert 1 <= len(roles) <= 3
            assert len(roles) == len(set(roles))

            for d_sum in suggestion["dishes"]:
                full = dish_by_id[d_sum["id"]]
                # Hard rule 2: Diet never violated
                if diet == "veg":
                    assert full["is_veg"]
                elif diet == "vegan":
                    assert full["is_vegan"]
                elif diet == "jain":
                    assert full["is_jain"]
                elif diet == "gluten_free":
                    assert full["is_gluten_free"]

                # Hard rule 3: Allergen exclusion & verification never violated
                if excluded:
                    assert full["allergen_verified"] is True
                    assert not set(excluded).intersection(full["verified_allergens"])


def test_unverified_allergen_dish_blocked_when_allergen_excluded(client):
    menu = client.get("/api/menu/dishes").json()
    unverified_ids = {d["id"] for d in menu if not d["allergen_verified"]}
    assert len(unverified_ids) >= 2  # seeded with unverified ingredients

    res = client.post(
        "/api/builder/suggest",
        json={
            "diet": "any",
            "excluded_allergens": ["nuts"],
            "budget_paise": 50000,
            "limit": 20,
        },
    )
    assert res.status_code == 200
    for s in res.json()["suggestions"]:
        for d in s["dishes"]:
            assert d["id"] not in unverified_ids


def test_nothing_fits_returns_closest_safe_option_with_gap(client):
    res = client.post(
        "/api/builder/suggest",
        json={
            "diet": "jain",
            "excluded_allergens": ["nuts"],
            "budget_paise": 1000,  # ₹10 -> impossible
            "min_protein_g": 30.0,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["suggestions"] == []
    assert body["closest_option"] is not None
    assert len(body["closest_option"]["missed"]) >= 1
    assert any("over your" in m for m in body["closest_option"]["missed"])

