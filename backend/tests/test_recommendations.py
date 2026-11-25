def test_rule_based_recommendations_beat_popular_for_constrained_diner(client):
    # diner@demo.local is seeded with diet=veg, excluded_allergens=["nuts"], min_protein_g=30
    # while global popular dishes include Chicken Tikka, Egg Curry, and Peanut Poha
    login = client.post(
        "/api/auth/login",
        json={"email": "diner@demo.local", "password": "diner123"},
    )
    assert login.status_code == 200
    hdr = {"Authorization": f"Bearer {login.json()['access_token']}"}

    res = client.get("/api/recommendations/compare", headers=hdr)
    assert res.status_code == 200
    body = res.json()

    rule = body["rule_based"]
    pop = body["popular"]

    assert len(rule["dishes"]) == 5
    assert len(pop["dishes"]) == 5
    # Safety invariant: rule-based NEVER violates hard rules
    assert rule["hard_rule_violations"] == 0
    assert all(not d["violates_hard_rules"] for d in rule["dishes"])
    # Naive popular list should have at least 1 violation for this veg/nut-free diner
    assert pop["hard_rule_violations"] >= 1
    # Goal fit of rule-based >= popular
    assert rule["avg_goal_fit"] >= pop["avg_goal_fit"]


def test_cold_start_new_user_gets_compliant_recommendations(client):
    reg = client.post(
        "/api/auth/register",
        json={
            "username": "Fresh Jain",
            "email": "fresh_jain@demo.local",
            "password": "password123",
        },
    )
    assert reg.status_code == 201
    assert reg.json()["user"]["username"] == "Fresh Jain"
    hdr = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    upd = client.patch(
        "/api/auth/preferences",
        headers=hdr,
        json={"diet": "jain", "excluded_allergens": ["dairy"], "budget_paise": 20000},
    )
    assert upd.status_code == 200

    res = client.get("/api/recommendations/compare", headers=hdr)
    assert res.status_code == 200
    rule = res.json()["rule_based"]
    assert len(rule["dishes"]) >= 1
    assert rule["hard_rule_violations"] == 0

