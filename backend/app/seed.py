"""Idempotent seed script for 6 synthetic Indian restaurants (~58 dishes), shared ingredients, distinct floor plans, users, tables, and historical orders."""
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import random

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.auth import hash_password
from app.db import SessionLocal
from app.models import (
    DiningTable,
    Dish,
    DishReview,
    Ingredient,
    Order,
    OrderItem,
    RecipeItem,
    Restaurant,
    RestaurantReview,
    User,
)
from app.services.nutrition import compute_dish_derived, dish_to_recipe_entries, sum_nutrients

# 6 distinct floor plans (Under Roof, Open Roof, Windows, Doors)
FLOOR_PLANS = {
    "protein-thali": [
        {"id": "z-indoor", "kind": "under_roof", "label": "Under Roof (Indoor AC)", "x": 16, "y": 36, "width": 430, "height": 410},
        {"id": "z-open", "kind": "open_roof", "label": "Open Roof (East Patio)", "x": 462, "y": 36, "width": 322, "height": 410},
        {"id": "w-north-1", "kind": "window", "label": "Window", "x": 70, "y": 28, "width": 150, "height": 14},
        {"id": "w-north-2", "kind": "window", "label": "Window", "x": 270, "y": 28, "width": 140, "height": 14},
        {"id": "w-west", "kind": "window", "label": "Window", "x": 8, "y": 150, "width": 14, "height": 160},
        {"id": "d-main", "kind": "door", "label": "Main Door", "x": 180, "y": 438, "width": 90, "height": 16},
        {"id": "d-patio", "kind": "door", "label": "Patio Door", "x": 442, "y": 180, "width": 22, "height": 70},
    ],
    "sattvik-jain": [
        {"id": "z-left", "kind": "under_roof", "label": "Under Roof (West Wing)", "x": 16, "y": 36, "width": 250, "height": 410},
        {"id": "z-court", "kind": "open_roof", "label": "Open Roof (Central Courtyard)", "x": 278, "y": 36, "width": 244, "height": 410},
        {"id": "z-right", "kind": "under_roof", "label": "Under Roof (East Wing)", "x": 534, "y": 36, "width": 250, "height": 410},
        {"id": "w-1", "kind": "window", "label": "Window", "x": 60, "y": 28, "width": 160, "height": 14},
        {"id": "w-2", "kind": "window", "label": "Window", "x": 580, "y": 28, "width": 160, "height": 14},
        {"id": "d-1", "kind": "door", "label": "Main Entrance", "x": 350, "y": 438, "width": 100, "height": 16},
    ],
    "dakshin-millet": [
        {"id": "z-front", "kind": "under_roof", "label": "Under Roof (Cafe Hall)", "x": 16, "y": 36, "width": 768, "height": 220},
        {"id": "z-garden", "kind": "open_roof", "label": "Open Roof (Back Garden)", "x": 16, "y": 268, "width": 768, "height": 180},
        {"id": "w-front-1", "kind": "window", "label": "Street Window", "x": 80, "y": 28, "width": 220, "height": 14},
        {"id": "w-front-2", "kind": "window", "label": "Street Window", "x": 480, "y": 28, "width": 220, "height": 14},
        {"id": "d-street", "kind": "door", "label": "Cafe Door", "x": 355, "y": 28, "width": 90, "height": 16},
        {"id": "d-garden", "kind": "door", "label": "Garden Door", "x": 355, "y": 252, "width": 90, "height": 16},
    ],
    "coastal-spice": [
        {"id": "z-deck", "kind": "open_roof", "label": "Open Roof (Breeze Deck)", "x": 16, "y": 36, "width": 440, "height": 410},
        {"id": "z-hall", "kind": "under_roof", "label": "Under Roof (Dining Hall)", "x": 470, "y": 36, "width": 314, "height": 410},
        {"id": "w-east", "kind": "window", "label": "Window", "x": 776, "y": 140, "width": 14, "height": 180},
        {"id": "d-main", "kind": "door", "label": "Main Door", "x": 580, "y": 438, "width": 90, "height": 16},
        {"id": "d-deck", "kind": "door", "label": "Deck Door", "x": 454, "y": 200, "width": 20, "height": 70},
    ],
    "punjabi-tandoor": [
        {"id": "z-hall", "kind": "under_roof", "label": "Under Roof (Main Dhaba Hall)", "x": 16, "y": 36, "width": 560, "height": 410},
        {"id": "z-balc", "kind": "open_roof", "label": "Open Roof (Side Veranda)", "x": 590, "y": 36, "width": 194, "height": 410},
        {"id": "w-1", "kind": "window", "label": "Window", "x": 70, "y": 28, "width": 180, "height": 14},
        {"id": "w-2", "kind": "window", "label": "Window", "x": 330, "y": 28, "width": 180, "height": 14},
        {"id": "d-1", "kind": "door", "label": "Main Door", "x": 240, "y": 438, "width": 100, "height": 16},
    ],
    "green-bowl": [
        {"id": "z-bar", "kind": "under_roof", "label": "Under Roof (Salad Bar)", "x": 16, "y": 36, "width": 340, "height": 410},
        {"id": "z-roof", "kind": "open_roof", "label": "Open Roof (Sky Lounge)", "x": 370, "y": 36, "width": 414, "height": 410},
        {"id": "w-west", "kind": "window", "label": "Panorama Window", "x": 8, "y": 100, "width": 14, "height": 240},
        {"id": "d-1", "kind": "door", "label": "Entry Door", "x": 130, "y": 438, "width": 90, "height": 16},
        {"id": "d-2", "kind": "door", "label": "Lounge Door", "x": 352, "y": 210, "width": 20, "height": 70},
    ],
}

TABLES_BY_RESTRO = {
    "protein-thali": [
        ("T1", 2, 40, 70, 80, 60), ("T2", 2, 160, 70, 80, 60),
        ("T3", 4, 290, 70, 110, 70), ("T4", 4, 490, 70, 110, 70),
        ("T5", 4, 640, 70, 110, 70), ("T6", 6, 70, 250, 150, 80),
        ("T7", 6, 260, 250, 150, 80), ("T8", 8, 520, 250, 190, 90),
    ],
    "sattvik-jain": [
        ("T1", 2, 40, 75, 80, 60), ("T2", 4, 140, 75, 100, 65),
        ("T3", 4, 340, 85, 110, 70), ("T4", 4, 340, 230, 110, 70),
        ("T5", 2, 560, 75, 80, 60), ("T6", 4, 660, 75, 100, 65),
        ("T7", 6, 60, 250, 150, 80), ("T8", 6, 580, 250, 150, 80),
    ],
    "dakshin-millet": [
        ("T1", 2, 45, 75, 80, 55), ("T2", 2, 155, 75, 80, 55),
        ("T3", 4, 270, 75, 110, 65), ("T4", 4, 430, 75, 110, 65),
        ("T5", 6, 590, 75, 150, 70), ("T6", 4, 80, 310, 115, 70),
        ("T7", 4, 310, 310, 115, 70), ("T8", 8, 520, 310, 190, 80),
    ],
    "coastal-spice": [
        ("T1", 2, 45, 75, 80, 60), ("T2", 4, 165, 75, 110, 65),
        ("T3", 4, 310, 75, 110, 65), ("T4", 6, 70, 240, 150, 80),
        ("T5", 6, 260, 240, 150, 80), ("T6", 2, 510, 80, 80, 60),
        ("T7", 4, 630, 80, 110, 65), ("T8", 6, 540, 240, 160, 80),
    ],
    "punjabi-tandoor": [
        ("T1", 4, 45, 75, 110, 65), ("T2", 4, 195, 75, 110, 65),
        ("T3", 6, 355, 75, 150, 75), ("T4", 6, 55, 240, 150, 80),
        ("T5", 8, 255, 240, 190, 85), ("T6", 2, 625, 85, 95, 60),
        ("T7", 2, 625, 185, 95, 60), ("T8", 4, 615, 290, 115, 70),
    ],
    "green-bowl": [
        ("T1", 2, 45, 80, 80, 60), ("T2", 2, 160, 80, 80, 60),
        ("T3", 4, 80, 230, 120, 70), ("T4", 2, 410, 80, 85, 60),
        ("T5", 4, 535, 80, 110, 65), ("T6", 4, 410, 220, 110, 65),
        ("T7", 6, 560, 220, 160, 80),
    ],
}

RESTAURANTS_DATA = [
    ("protein-thali", "Protein Thali House", "North Indian & High-Protein", "Indiranagar", "Macro-friendly North Indian bowls, grilled proteins, and homestyle dals.", "admin@demo.local"),
    ("sattvik-jain", "Sattvik Jain Kitchen", "Pure Veg & Jain", "Jayanagar", "No-onion, no-garlic wholesome khichdis, chillas, and fresh salads.", "admin.jain@demo.local"),
    ("dakshin-millet", "Dakshin & Millet Cafe", "South Indian, Vegan & Gluten-Free", "Koramangala", "Fermented idlis, millet rotis, plant-based bowls, and canteen specials.", "admin.dakshin@demo.local"),
    ("coastal-spice", "Coastal Spice & Curry", "Coastal & High-Protein", "HSR Layout", "Fresh coastal curries, coconut-infused dals, and open-air breeze deck.", "admin.coastal@demo.local"),
    ("punjabi-tandoor", "Punjabi Tandoor Express", "Tandoori & Hearty Bowls", "Whitefield", "Char-grilled tandoori bowls, slow-simmered rajma, and chilled lassis.", "admin.tandoor@demo.local"),
    ("green-bowl", "Green Bowl & Sprouts Co.", "Light, Vegan & Salad Bowls", "MG Road", "Calorie-conscious grain bowls, sprouted salads, and rooftop seating.", "admin.green@demo.local"),
]

# Shared global ingredient library
INGREDIENTS_DATA = [
    ("Paneer", "g", {"calories": 265, "protein_g": 18.3, "carbs_g": 1.2, "fat_g": 20.8, "fiber_g": 0.0}, True, False, True, True, ["dairy"], True, 2500),
    ("Tofu", "g", {"calories": 144, "protein_g": 15.8, "carbs_g": 2.8, "fat_g": 8.7, "fiber_g": 2.3}, True, True, True, True, ["soy"], True, 2000),
    ("Soya Chunks", "g", {"calories": 345, "protein_g": 52.0, "carbs_g": 33.0, "fat_g": 0.5, "fiber_g": 13.0}, True, True, True, True, ["soy"], True, 1500),
    ("Chicken Breast", "g", {"calories": 165, "protein_g": 31.0, "carbs_g": 0.0, "fat_g": 3.6, "fiber_g": 0.0}, False, False, False, True, [], True, 3000),
    ("Rohu Fish Fillet", "g", {"calories": 115, "protein_g": 20.5, "carbs_g": 0.0, "fat_g": 3.2, "fiber_g": 0.0}, False, False, False, True, ["fish"], True, 3000),
    ("Boiled Egg", "g", {"calories": 155, "protein_g": 13.0, "carbs_g": 1.1, "fat_g": 11.0, "fiber_g": 0.0}, False, False, False, True, ["egg"], True, 1500),
    ("Moong Dal", "g", {"calories": 347, "protein_g": 24.0, "carbs_g": 63.0, "fat_g": 1.2, "fiber_g": 16.0}, True, True, True, True, [], True, 0),
    ("Toor Dal", "g", {"calories": 343, "protein_g": 22.0, "carbs_g": 62.0, "fat_g": 1.5, "fiber_g": 15.0}, True, True, True, True, [], True, 0),
    ("Rajma", "g", {"calories": 333, "protein_g": 24.0, "carbs_g": 60.0, "fat_g": 0.8, "fiber_g": 15.2}, True, True, True, True, [], True, 0),
    ("Chole (Chickpeas)", "g", {"calories": 364, "protein_g": 19.0, "carbs_g": 61.0, "fat_g": 6.0, "fiber_g": 17.0}, True, True, True, True, [], True, 0),
    ("Quinoa (raw)", "g", {"calories": 368, "protein_g": 14.1, "carbs_g": 64.2, "fat_g": 6.1, "fiber_g": 7.0}, True, True, True, True, [], True, 0),
    ("Basmati Rice (raw)", "g", {"calories": 356, "protein_g": 7.0, "carbs_g": 78.0, "fat_g": 0.6, "fiber_g": 1.3}, True, True, True, True, [], True, 0),
    ("Brown Rice (raw)", "g", {"calories": 362, "protein_g": 7.5, "carbs_g": 76.0, "fat_g": 2.7, "fiber_g": 3.4}, True, True, True, True, [], True, 0),
    ("Whole Wheat Atta", "g", {"calories": 340, "protein_g": 12.1, "carbs_g": 71.0, "fat_g": 1.7, "fiber_g": 11.2}, True, True, True, False, ["gluten"], True, 0),
    ("Jowar Flour", "g", {"calories": 349, "protein_g": 10.4, "carbs_g": 72.6, "fat_g": 1.9, "fiber_g": 9.7}, True, True, True, True, [], True, 0),
    ("Ragi Flour", "g", {"calories": 328, "protein_g": 7.3, "carbs_g": 72.0, "fat_g": 1.3, "fiber_g": 11.5}, True, True, True, True, [], True, 0),
    ("Besan (Gram Flour)", "g", {"calories": 387, "protein_g": 22.0, "carbs_g": 58.0, "fat_g": 6.7, "fiber_g": 10.8}, True, True, True, True, [], True, 0),
    ("Poha (Flattened Rice)", "g", {"calories": 346, "protein_g": 6.6, "carbs_g": 77.0, "fat_g": 1.2, "fiber_g": 2.0}, True, True, True, True, [], True, 0),
    ("Rava (Semolina)", "g", {"calories": 360, "protein_g": 12.7, "carbs_g": 72.8, "fat_g": 1.1, "fiber_g": 3.9}, True, True, True, False, ["gluten"], True, 0),
    ("Idli Batter", "g", {"calories": 150, "protein_g": 4.8, "carbs_g": 30.0, "fat_g": 0.8, "fiber_g": 1.8}, True, True, True, True, [], True, 0),
    ("Curd (Dahi)", "g", {"calories": 61, "protein_g": 3.5, "carbs_g": 4.7, "fat_g": 3.3, "fiber_g": 0.0}, True, False, True, True, ["dairy"], True, 1000),
    ("Milk (Toned)", "ml", {"calories": 58, "protein_g": 3.2, "carbs_g": 4.8, "fat_g": 3.0, "fiber_g": 0.0}, True, False, True, True, ["dairy"], True, 0),
    ("Butter", "g", {"calories": 717, "protein_g": 0.9, "carbs_g": 0.1, "fat_g": 81.0, "fiber_g": 0.0}, True, False, True, True, ["dairy"], True, 1000),
    ("Ghee", "g", {"calories": 900, "protein_g": 0.0, "carbs_g": 0.0, "fat_g": 100.0, "fiber_g": 0.0}, True, False, True, True, ["dairy"], True, 1200),
    ("Groundnut Oil", "ml", {"calories": 884, "protein_g": 0.0, "carbs_g": 0.0, "fat_g": 100.0, "fiber_g": 0.0}, True, True, True, True, [], True, 0),
    ("Onion", "g", {"calories": 40, "protein_g": 1.1, "carbs_g": 9.3, "fat_g": 0.1, "fiber_g": 1.7}, True, True, False, True, [], True, 0),
    ("Tomato", "g", {"calories": 18, "protein_g": 0.9, "carbs_g": 3.9, "fat_g": 0.2, "fiber_g": 1.2}, True, True, True, True, [], True, 0),
    ("Spinach (Palak)", "g", {"calories": 23, "protein_g": 2.9, "carbs_g": 3.6, "fat_g": 0.4, "fiber_g": 2.2}, True, True, True, True, [], True, 0),
    ("Mixed Vegetables", "g", {"calories": 45, "protein_g": 2.2, "carbs_g": 8.5, "fat_g": 0.3, "fiber_g": 3.1}, True, True, True, True, [], True, 0),
    ("Cucumber", "g", {"calories": 15, "protein_g": 0.7, "carbs_g": 3.6, "fat_g": 0.1, "fiber_g": 0.5}, True, True, True, True, [], True, 0),
    ("Peanuts", "g", {"calories": 567, "protein_g": 25.8, "carbs_g": 16.1, "fat_g": 49.2, "fiber_g": 8.5}, True, True, True, True, ["nuts"], True, 800),
    ("Cashews", "g", {"calories": 553, "protein_g": 18.2, "carbs_g": 30.2, "fat_g": 43.8, "fiber_g": 3.3}, True, True, True, True, ["nuts"], True, 1500),
    ("Coconut", "g", {"calories": 354, "protein_g": 3.3, "carbs_g": 15.2, "fat_g": 33.5, "fiber_g": 9.0}, True, True, True, True, [], True, 0),
    ("Jaggery", "g", {"calories": 383, "protein_g": 0.4, "carbs_g": 98.0, "fat_g": 0.1, "fiber_g": 0.0}, True, True, True, True, [], True, 500),
    ("Lemon Juice", "ml", {"calories": 22, "protein_g": 0.4, "carbs_g": 6.9, "fat_g": 0.2, "fiber_g": 0.3}, True, True, True, True, [], True, 0),
    ("Sprouted Moong", "g", {"calories": 30, "protein_g": 3.0, "carbs_g": 5.9, "fat_g": 0.2, "fiber_g": 1.8}, True, True, True, True, [], True, 0),
    ("Sattu (Roasted Gram)", "g", {"calories": 406, "protein_g": 25.0, "carbs_g": 65.0, "fat_g": 5.0, "fiber_g": 18.0}, True, True, True, True, [], True, 0),
    ("Oats", "g", {"calories": 389, "protein_g": 16.9, "carbs_g": 66.3, "fat_g": 6.9, "fiber_g": 10.6}, True, True, True, True, [], True, 0),
    ("House Secret Masala", "g", {"calories": 280, "protein_g": 8.0, "carbs_g": 45.0, "fat_g": 9.0, "fiber_g": 12.0}, True, True, False, True, [], False, 0),
    ("Vendor Sev Topping", "g", {"calories": 520, "protein_g": 14.0, "carbs_g": 48.0, "fat_g": 30.0, "fiber_g": 6.0}, True, True, True, True, [], False, 500),
]

# ~58 dishes across 6 restaurants
DISHES_DATA = [
    # --- 1. Protein Thali House (11) ---
    ("protein-thali", "Paneer Bhurji Bowl", "Scrambled spiced cottage cheese with tomatoes and butter.", "main", 16000, "1 bowl (250g)", True, 2, [("Paneer", 130, False), ("Tomato", 60, False), ("Onion", 40, True), ("Butter", 12, True)]),
    ("protein-thali", "Grilled Chicken Tikka Bowl", "Char-grilled chicken breast over brown rice with curd marinade.", "main", 19000, "1 bowl (300g)", True, 2, [("Chicken Breast", 150, False), ("Brown Rice (raw)", 65, False), ("Curd (Dahi)", 40, True), ("Groundnut Oil", 6, False)]),
    ("protein-thali", "Egg Curry & Rice", "Homestyle boiled eggs in tomato-onion masala with steamed rice.", "main", 14000, "1 plate (320g)", True, 2, [("Boiled Egg", 120, False), ("Basmati Rice (raw)", 70, False), ("Tomato", 60, False), ("Onion", 40, False), ("Groundnut Oil", 8, False)]),
    ("protein-thali", "Rajma Chawal", "Slow-simmered kidney beans served over steamed basmati rice.", "main", 12000, "1 bowl (320g)", True, 1, [("Rajma", 70, False), ("Basmati Rice (raw)", 75, False), ("Tomato", 50, False), ("Onion", 35, False), ("Groundnut Oil", 6, False)]),
    ("protein-thali", "Soya Chunks Pulao", "Fragrant basmati rice cooked with protein-rich soya chunks.", "main", 13000, "1 plate (300g)", True, 2, [("Soya Chunks", 50, False), ("Basmati Rice (raw)", 70, False), ("Mixed Vegetables", 60, False), ("Groundnut Oil", 8, False)]),
    ("protein-thali", "Whole Wheat Phulka (2 pcs)", "Soft oil-free whole wheat rotis.", "side", 3500, "2 rotis (80g)", False, 0, [("Whole Wheat Atta", 60, False)]),
    ("protein-thali", "Cucumber Raita", "Cooling whisked curd with grated cucumber.", "side", 4500, "1 katori (130g)", False, 0, [("Curd (Dahi)", 100, False), ("Cucumber", 40, False)]),
    ("protein-thali", "Boiled Egg Whites & Chaat", "Two boiled eggs dusted with lemon and pepper.", "side", 5500, "2 eggs (100g)", False, 1, [("Boiled Egg", 100, False), ("Lemon Juice", 5, False)]),
    ("protein-thali", "Spiced Chaas (Buttermilk)", "Light salted buttermilk for digestion.", "drink", 3000, "1 glass (250ml)", False, 0, [("Curd (Dahi)", 70, False)]),
    ("protein-thali", "Sattu Cooler (Salted)", "High-protein roasted gram flour drink with lemon.", "drink", 4500, "1 glass (300ml)", False, 0, [("Sattu (Roasted Gram)", 40, False), ("Lemon Juice", 15, False)]),
    ("protein-thali", "Sweet Lassi", "Rich whisked curd sweetened with jaggery.", "drink", 5500, "1 glass (250ml)", False, 0, [("Curd (Dahi)", 150, False), ("Jaggery", 20, True)]),

    # --- 2. Sattvik Jain Kitchen (10) ---
    ("sattvik-jain", "Jain Palak Paneer", "Creamy spinach gravy with soft paneer cubes, no onion or garlic.", "main", 15500, "1 bowl (260g)", True, 1, [("Paneer", 120, False), ("Spinach (Palak)", 120, False), ("Tomato", 40, False), ("Ghee", 10, True)]),
    ("sattvik-jain", "Jain Moong Dal Khichdi", "Comforting yellow moong dal and rice khichdi tempered with ghee.", "main", 11000, "1 bowl (300g)", True, 0, [("Moong Dal", 55, False), ("Basmati Rice (raw)", 55, False), ("Ghee", 10, True)]),
    ("sattvik-jain", "Besan Chilla (2 pcs)", "Savoury gram-flour protein pancakes with veggies.", "main", 9500, "2 chillas (200g)", True, 1, [("Besan (Gram Flour)", 80, False), ("Mixed Vegetables", 60, False), ("Tomato", 30, False), ("Groundnut Oil", 8, False)]),
    ("sattvik-jain", "Sattvik Soya Pulao", "No-onion protein soya pulao with seasonal vegetables.", "main", 13000, "1 plate (300g)", True, 1, [("Soya Chunks", 50, False), ("Basmati Rice (raw)", 70, False), ("Mixed Vegetables", 60, False), ("Groundnut Oil", 8, False)]),
    ("sattvik-jain", "Jowar Roti (1 pc)", "Freshly patted gluten-free sorghum flatbread.", "side", 3500, "1 roti (70g)", False, 0, [("Jowar Flour", 55, False)]),
    ("sattvik-jain", "Sprouted Moong Salad", "Crisp moong sprouts with cucumber, tomato, and lemon.", "side", 6000, "1 bowl (160g)", True, 0, [("Sprouted Moong", 90, False), ("Cucumber", 50, False), ("Tomato", 30, False), ("Lemon Juice", 10, False)]),
    ("sattvik-jain", "Palak Dal Fry (Small)", "Protein-packed toor dal simmered with spinach.", "side", 7000, "1 katori (180g)", True, 1, [("Toor Dal", 45, False), ("Spinach (Palak)", 60, False), ("Ghee", 6, True)]),
    ("sattvik-jain", "Cashew Veg Stir-Fry", "Sauteed seasonal vegetables topped with toasted cashews.", "side", 8500, "1 bowl (170g)", True, 1, [("Mixed Vegetables", 120, False), ("Cashews", 25, True), ("Groundnut Oil", 5, False)]),
    ("sattvik-jain", "Fresh Nimbu Pani", "Refreshing lemon water lightly sweetened with jaggery.", "drink", 2500, "1 glass (250ml)", False, 0, [("Lemon Juice", 25, False), ("Jaggery", 12, True)]),
    ("sattvik-jain", "Badam-Cashew Protein Milk", "Warm toned milk blended with ground cashews and jaggery.", "drink", 7000, "1 glass (250ml)", False, 0, [("Milk (Toned)", 220, False), ("Cashews", 15, True), ("Jaggery", 10, True)]),

    # --- 3. Dakshin & Millet Cafe (10) ---
    ("dakshin-millet", "Tofu Bhurji (Vegan)", "High-protein spiced tofu crumble cooked in groundnut oil.", "main", 15000, "1 bowl (240g)", True, 2, [("Tofu", 150, False), ("Tomato", 60, False), ("Onion", 40, True), ("Groundnut Oil", 8, False)]),
    ("dakshin-millet", "Chole & Jowar Bhakri", "Spiced chickpea curry paired with gluten-free jowar flatbread.", "main", 12500, "1 plate (280g)", True, 2, [("Chole (Chickpeas)", 70, False), ("Jowar Flour", 70, False), ("Tomato", 50, False), ("Onion", 35, False), ("Groundnut Oil", 7, False)]),
    ("dakshin-millet", "Kanda Poha with Peanuts", "Flattened rice tempered with onions and roasted peanuts.", "main", 7500, "1 plate (220g)", True, 1, [("Poha (Flattened Rice)", 70, False), ("Onion", 40, False), ("Peanuts", 20, True), ("Groundnut Oil", 6, False)]),
    ("dakshin-millet", "Steamed Idli Platter (3 pcs)", "Soft fermented rice-lentil idlis with coconut chutney.", "main", 8500, "3 idlis (240g)", True, 0, [("Idli Batter", 210, False), ("Coconut", 25, True)]),
    ("dakshin-millet", "Oats & Moong Dal Upma", "High-fiber savoury oats cooked with moong dal and veggies.", "main", 10000, "1 bowl (250g)", True, 1, [("Oats", 55, False), ("Moong Dal", 25, False), ("Mixed Vegetables", 60, False), ("Groundnut Oil", 5, False)]),
    ("dakshin-millet", "Canteen Special Masala Khichdi", "Spicy canteen khichdi finished with house secret masala.", "main", 11500, "1 bowl (300g)", True, 3, [("Toor Dal", 50, False), ("Basmati Rice (raw)", 60, False), ("House Secret Masala", 12, False), ("Groundnut Oil", 8, False)]),
    ("dakshin-millet", "Roasted Peanut & Chana Mix", "Crunchy high-protein roasted peanut snack bowl.", "side", 5000, "1 bowl (60g)", False, 1, [("Peanuts", 45, False), ("Onion", 20, True), ("Tomato", 20, True)]),
    ("dakshin-millet", "Street-Style Sev Chaat", "Tangy sprout chaat topped with vendor sev.", "side", 6500, "1 plate (150g)", False, 2, [("Sprouted Moong", 80, False), ("Tomato", 40, False), ("Vendor Sev Topping", 25, True)]),
    ("dakshin-millet", "Unsweetened Nimbu Soda", "Zero-added-sugar lemon refresher.", "drink", 2500, "1 glass (250ml)", False, 0, [("Lemon Juice", 25, False)]),
    ("dakshin-millet", "Filter Coffee (Low Sugar)", "South Indian milk coffee with a hint of jaggery.", "drink", 4000, "1 cup (180ml)", False, 0, [("Milk (Toned)", 140, False), ("Jaggery", 8, True)]),

    # --- 4. Coastal Spice & Curry (9) ---
    ("coastal-spice", "Malabar Fish Curry & Brown Rice", "Tangy coconut fish curry served with nutty brown rice.", "main", 21000, "1 bowl (320g)", True, 2, [("Rohu Fish Fillet", 150, False), ("Brown Rice (raw)", 65, False), ("Coconut", 35, False), ("Tomato", 50, False), ("Groundnut Oil", 6, False)]),
    ("coastal-spice", "Coconut Tofu & Chickpea Curry", "Creamy vegan coconut curry loaded with chickpeas and tofu.", "main", 16500, "1 bowl (300g)", True, 2, [("Tofu", 110, False), ("Chole (Chickpeas)", 55, False), ("Coconut", 30, False), ("Tomato", 50, False), ("Groundnut Oil", 6, False)]),
    ("coastal-spice", "Mangalorean Egg Roast Bowl", "Spicy pan-roasted eggs with red-rice-style brown rice.", "main", 15000, "1 bowl (290g)", True, 3, [("Boiled Egg", 130, False), ("Brown Rice (raw)", 65, False), ("Onion", 50, False), ("Tomato", 40, False), ("Groundnut Oil", 7, False)]),
    ("coastal-spice", "Coastal Moong & Coconut Dal", "Silky yellow moong dal finished with fresh grated coconut.", "main", 12000, "1 bowl (280g)", True, 1, [("Moong Dal", 75, False), ("Coconut", 25, True), ("Tomato", 40, False), ("Groundnut Oil", 5, False)]),
    ("coastal-spice", "Ragi Dosa (2 pcs)", "Crisp finger-millet crepes served warm.", "side", 6500, "2 dosas (150g)", False, 0, [("Ragi Flour", 65, False), ("Groundnut Oil", 5, False)]),
    ("coastal-spice", "Coconut Cucumber Kosambari", "Light South Indian sprouted moong & coconut salad.", "side", 6000, "1 bowl (150g)", True, 0, [("Sprouted Moong", 70, False), ("Cucumber", 50, False), ("Coconut", 15, True), ("Lemon Juice", 10, False)]),
    ("coastal-spice", "Spiced Fish Fry Strips", "Pan-seared coastal spiced fish strips.", "side", 11500, "1 plate (120g)", False, 2, [("Rohu Fish Fillet", 110, False), ("Groundnut Oil", 6, False), ("Lemon Juice", 5, False)]),
    ("coastal-spice", "Kokum-Style Lemon Cooler", "Zesty chilled lemon refresher with a touch of jaggery.", "drink", 3500, "1 glass (250ml)", False, 0, [("Lemon Juice", 30, False), ("Jaggery", 10, True)]),
    ("coastal-spice", "Spiced Buttermilk (Neer Mor)", "Thin South Indian spiced curd cooler.", "drink", 3000, "1 glass (250ml)", False, 0, [("Curd (Dahi)", 65, False)]),

    # --- 5. Punjabi Tandoor Express (9) ---
    ("punjabi-tandoor", "Tandoori Paneer Tikka Platter", "Smoky char-grilled paneer cubes with spiced curd dip.", "main", 18500, "1 platter (260g)", True, 2, [("Paneer", 150, False), ("Curd (Dahi)", 45, True), ("Onion", 35, True), ("Groundnut Oil", 7, False)]),
    ("punjabi-tandoor", "Tandoori Chicken & Phulka Meal", "Lean grilled chicken breast paired with two whole wheat phulkas.", "main", 21000, "1 plate (300g)", True, 2, [("Chicken Breast", 160, False), ("Whole Wheat Atta", 60, False), ("Curd (Dahi)", 35, True), ("Groundnut Oil", 5, False)]),
    ("punjabi-tandoor", "Amritsari Chole & Wheat Roti", "Hearty chickpea masala with whole wheat rotis.", "main", 13500, "1 plate (300g)", True, 2, [("Chole (Chickpeas)", 75, False), ("Whole Wheat Atta", 65, False), ("Tomato", 50, False), ("Onion", 35, False), ("Butter", 10, True)]),
    ("punjabi-tandoor", "Dhaba Dal Tadka & Rice", "Classic yellow toor dal tempered with ghee over basmati rice.", "main", 12500, "1 bowl (310g)", True, 1, [("Toor Dal", 65, False), ("Basmati Rice (raw)", 70, False), ("Tomato", 40, False), ("Ghee", 10, True)]),
    ("punjabi-tandoor", "Soya Tikka Masala Bowl", "Charred soya chunks tossed in tangy tomato-onion gravy.", "main", 14500, "1 bowl (270g)", True, 3, [("Soya Chunks", 60, False), ("Tomato", 70, False), ("Onion", 40, True), ("Curd (Dahi)", 40, True), ("Groundnut Oil", 7, False)]),
    ("punjabi-tandoor", "Tandoori Roti (2 pcs)", "Crisp whole wheat tandoor-baked flatbreads.", "side", 4000, "2 rotis (90g)", False, 0, [("Whole Wheat Atta", 70, False)]),
    ("punjabi-tandoor", "Dahi Onion Salad", "Cooling spiced curd with sliced cucumber and onion.", "side", 4500, "1 bowl (130g)", False, 0, [("Curd (Dahi)", 90, False), ("Cucumber", 30, False), ("Onion", 20, True)]),
    ("punjabi-tandoor", "Punjabi Salted Lassi", "Thick churned salted yogurt drink.", "drink", 5000, "1 glass (280ml)", False, 0, [("Curd (Dahi)", 140, False)]),
    ("punjabi-tandoor", "Masala Sattu Shikanji", "High-protein roasted gram flour & lemon cooler.", "drink", 4500, "1 glass (300ml)", False, 0, [("Sattu (Roasted Gram)", 45, False), ("Lemon Juice", 15, False)]),

    # --- 6. Green Bowl & Sprouts Co. (9) ---
    ("green-bowl", "Quinoa & Tofu Power Bowl", "Complete plant-protein quinoa bowl with seared tofu and greens.", "main", 17500, "1 bowl (290g)", True, 1, [("Quinoa (raw)", 65, False), ("Tofu", 130, False), ("Spinach (Palak)", 70, False), ("Cucumber", 50, False), ("Lemon Juice", 15, False)]),
    ("green-bowl", "High-Fiber Rajma Quinoa Bowl", "Hearty kidney beans over fluffy quinoa with fresh tomato salsa.", "main", 15500, "1 bowl (300g)", True, 1, [("Quinoa (raw)", 60, False), ("Rajma", 65, False), ("Tomato", 60, False), ("Cucumber", 40, False), ("Lemon Juice", 10, False)]),
    ("green-bowl", "Soya & Spinach Protein Bowl", "Ultra-lean soya chunks tossed with baby spinach and oats.", "main", 14000, "1 bowl (270g)", True, 1, [("Soya Chunks", 55, False), ("Spinach (Palak)", 100, False), ("Oats", 40, False), ("Tomato", 50, False), ("Groundnut Oil", 5, False)]),
    ("green-bowl", "Jain Paneer & Sprout Grain Bowl", "No-onion grilled paneer cubes over moong sprouts and veggies.", "main", 16000, "1 bowl (270g)", True, 0, [("Paneer", 110, False), ("Sprouted Moong", 80, False), ("Mixed Vegetables", 80, False), ("Lemon Juice", 15, False)]),
    ("green-bowl", "Ragi & Besan Savory Pancakes", "Gluten-free ragi-besan high-fiber pancakes.", "side", 8000, "2 pcs (170g)", True, 1, [("Ragi Flour", 40, False), ("Besan (Gram Flour)", 45, False), ("Spinach (Palak)", 40, False), ("Groundnut Oil", 5, False)]),
    ("green-bowl", "Crunchy Peanut Sprout Bowl", "Protein-dense moong sprouts topped with roasted peanuts.", "side", 7000, "1 bowl (160g)", True, 0, [("Sprouted Moong", 90, False), ("Peanuts", 25, True), ("Cucumber", 45, False), ("Lemon Juice", 10, False)]),
    ("green-bowl", "Green Spinach Cucumber Bowl", "Ultra-light 60 kcal detox salad bowl.", "side", 5500, "1 bowl (180g)", False, 0, [("Spinach (Palak)", 80, False), ("Cucumber", 80, False), ("Tomato", 40, False), ("Lemon Juice", 10, False)]),
    ("green-bowl", "Zero-Cal Nimbu Mint Fizz", "Unsweetened sparkling lemon refresher.", "drink", 3000, "1 glass (250ml)", False, 0, [("Lemon Juice", 25, False)]),
    ("green-bowl", "Sattu Protein Shake (Vegan)", "Smooth roasted gram flour protein cooler.", "drink", 5000, "1 glass (300ml)", False, 0, [("Sattu (Roasted Gram)", 45, False), ("Lemon Juice", 15, False)]),
]


RESTAURANT_IMAGES = {
    "protein-thali": "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=800&q=80",
    "sattvik-jain": "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80",
    "dakshin-millet": "https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=800&q=80",
    "coastal-spice": "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80",
    "punjabi-tandoor": "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80",
    "green-bowl": "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80",
}

DISH_IMAGES = {
    "paneer": "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=600&q=80",
    "chicken": "https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=600&q=80",
    "fish": "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?auto=format&fit=crop&w=600&q=80",
    "egg": "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=600&q=80",
    "idli": "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=600&q=80",
    "dosa": "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=600&q=80",
    "salad": "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=600&q=80",
    "quinoa": "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80",
    "dal": "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=600&q=80",
    "khichdi": "https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=600&q=80",
    "pulao": "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=600&q=80",
    "roti": "https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=600&q=80",
    "coffee": "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=600&q=80",
    "lassi": "https://images.unsplash.com/photo-1571091718767-18b5b1457add?auto=format&fit=crop&w=600&q=80",
    "drink": "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=600&q=80",
    "side": "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=600&q=80",
    "main": "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=600&q=80",
}


def _dish_image(name: str, role: str) -> str:
    low = name.lower()
    for kw in ("paneer", "chicken", "fish", "egg", "idli", "dosa", "salad", "quinoa", "khichdi", "pulao", "dal", "roti", "phulka", "bhakri", "coffee", "lassi"):
        if kw in low:
            key = "roti" if kw in ("phulka", "bhakri") else kw
            return DISH_IMAGES[key]
    return DISH_IMAGES.get(role, DISH_IMAGES["main"])


def seed_db(db: Session) -> None:
    db.execute(
        text(
            "TRUNCATE TABLE dish_reviews, restaurant_reviews, order_items, orders, bookings, dining_tables, "
            "recipe_items, dishes, ingredients, users, restaurants RESTART IDENTITY CASCADE"
        )
    )

    # 1. Restaurants + Per-restaurant Admins
    restro_map: dict[str, Restaurant] = {}
    admins: list[User] = []
    for slug, name, cuisine, area, desc, admin_email in RESTAURANTS_DATA:
        r = Restaurant(
            slug=slug,
            name=name,
            cuisine=cuisine,
            area=area,
            description=desc,
            image_url=RESTAURANT_IMAGES[slug],
            floor_plan_elements=[dict(el) for el in FLOOR_PLANS[slug]],
            is_active=True,
        )
        db.add(r)
        db.flush()
        restro_map[slug] = r
        admins.append(
            User(
                username=f"{name.split()[0]} Admin",
                email=admin_email,
                password_hash=hash_password("admin123"),
                role="admin",
                restaurant_id=r.id,
                saved_preferences={},
            )
        )

    # 2. Diners
    diner1 = User(
        username="Arjun Mehta",
        email="diner@demo.local",
        password_hash=hash_password("diner123"),
        role="diner",
        saved_preferences={
            "diet": "veg",
            "excluded_allergens": ["nuts"],
            "budget_paise": 20000,
            "min_protein_g": 30.0,
            "max_calories": 700.0,
        },
    )
    diner2 = User(
        username="Priya Sharma",
        email="priya@demo.local",
        password_hash=hash_password("diner123"),
        role="diner",
        saved_preferences={
            "diet": "jain",
            "excluded_allergens": [],
            "budget_paise": 18000,
            "min_protein_g": 22.0,
        },
    )
    diner3 = User(
        username="Rohan Nair",
        email="rohan@demo.local",
        password_hash=hash_password("diner123"),
        role="diner",
        saved_preferences={
            "diet": "any",
            "excluded_allergens": [],
            "budget_paise": 25000,
            "min_protein_g": 35.0,
        },
    )
    db.add_all([*admins, diner1, diner2, diner3])
    db.flush()

    # 3. Shared Ingredients
    ing_map: dict[str, Ingredient] = {}
    for row in INGREDIENTS_DATA:
        ing = Ingredient(
            name=row[0],
            unit=row[1],
            per_100_unit_nutrients=row[2],
            is_veg=row[3],
            is_vegan=row[4],
            is_jain=row[5],
            is_gluten_free=row[6],
            allergens=row[7],
            allergen_verified=row[8],
            default_price_delta_paise=row[9],
        )
        db.add(ing)
        ing_map[ing.name] = ing
    db.flush()

    # 4. Dishes + Recipes per Restaurant
    dish_map: dict[str, Dish] = {}
    for row in DISHES_DATA:
        restro_slug = row[0]
        dish = Dish(
            restaurant_id=restro_map[restro_slug].id,
            name=row[1],
            description=row[2],
            image_url=_dish_image(row[1], row[3]),
            role=row[3],
            base_price_paise=row[4],
            portion_label=row[5],
            allow_half_portion=row[6],
            spice_level=row[7],
            is_active=True,
        )
        db.add(dish)
        db.flush()
        for ing_name, qty, is_rem in row[8]:
            db.add(
                RecipeItem(
                    dish_id=dish.id,
                    ingredient_id=ing_map[ing_name].id,
                    quantity=Decimal(str(qty)),
                    is_removable=is_rem,
                )
            )
        dish_map[dish.name] = dish
    db.flush()

    # 5. Distinct Dining Tables per Restaurant
    table_count = 0
    for slug, r in restro_map.items():
        for label, cap, x, y, w, h in TABLES_BY_RESTRO[slug]:
            db.add(
                DiningTable(
                    restaurant_id=r.id,
                    label=label,
                    capacity=cap,
                    x=x,
                    y=y,
                    width=w,
                    height=h,
                    is_active=True,
                )
            )
            table_count += 1
    db.flush()

    # 6. Historical orders across all 6 restaurants & 3 diners
    rng = random.Random(42)
    now = datetime.now(timezone.utc)
    for dish in dish_map.values():
        db.refresh(dish)

    diner_pools = [
        (diner1, "protein-thali", ["Paneer Bhurji Bowl", "Rajma Chawal", "Spiced Chaas (Buttermilk)", "Cucumber Raita", "Soya Chunks Pulao", "Sattu Cooler (Salted)"], 8),
        (diner1, "dakshin-millet", ["Steamed Idli Platter (3 pcs)", "Oats & Moong Dal Upma", "Tofu Bhurji (Vegan)"], 5),
        (diner1, "green-bowl", ["Quinoa & Tofu Power Bowl", "High-Fiber Rajma Quinoa Bowl", "Sattu Protein Shake (Vegan)"], 5),
        (diner2, "sattvik-jain", ["Jain Palak Paneer", "Jain Moong Dal Khichdi", "Sattvik Soya Pulao", "Besan Chilla (2 pcs)", "Sprouted Moong Salad", "Fresh Nimbu Pani"], 10),
        (diner2, "green-bowl", ["Jain Paneer & Sprout Grain Bowl", "Green Spinach Cucumber Bowl"], 4),
        (diner3, "protein-thali", ["Grilled Chicken Tikka Bowl", "Egg Curry & Rice", "Boiled Egg Whites & Chaat", "Sweet Lassi"], 10),
        (diner3, "coastal-spice", ["Malabar Fish Curry & Brown Rice", "Mangalorean Egg Roast Bowl", "Spiced Fish Fry Strips"], 6),
        (diner3, "punjabi-tandoor", ["Tandoori Chicken & Phulka Meal", "Tandoori Paneer Tikka Platter", "Punjabi Salted Lassi"], 6),
        (diner3, "dakshin-millet", ["Kanda Poha with Peanuts", "Roasted Peanut & Chana Mix", "Filter Coffee (Low Sugar)"], 6),
    ]

    order_count = 0
    for user, slug, pool_names, count in diner_pools:
        restro_id = restro_map[slug].id
        for i in range(count):
            chosen_names = rng.sample(pool_names, k=min(len(pool_names), rng.choice([1, 2])))
            items_to_add = []
            total_price = 0
            nutrients_list = []
            for dname in chosen_names:
                dish = dish_map[dname]
                derived = compute_dish_derived(dish_to_recipe_entries(dish))
                snap = {
                    "dish_name": dish.name,
                    "portion": "full",
                    "removed_ingredients": [],
                    "unit_price_paise": dish.base_price_paise,
                    "nutrients_estimated": derived.nutrients_estimated,
                    "verified_allergens": derived.verified_allergens,
                }
                items_to_add.append(OrderItem(dish_id=dish.id, quantity=1, snapshot=snap))
                total_price += dish.base_price_paise
                nutrients_list.append(derived.nutrients_estimated)

            order = Order(
                user_id=user.id,
                restaurant_id=restro_id,
                total_price_paise=total_price,
                total_nutrients_snapshot=sum_nutrients(nutrients_list),
                created_at=now - timedelta(days=count - i, hours=rng.randint(1, 8)),
                items=items_to_add,
            )
            db.add(order)
            order_count += 1

    # 7. Separate Verified Restaurant Reviews & Dish Reviews (all match seeded orders!)
    db.add_all(
        [
            RestaurantReview(restaurant_id=restro_map["protein-thali"].id, user_id=diner1.id, rating=5, comment="Great protein-to-price ratio and super clear macros."),
            RestaurantReview(restaurant_id=restro_map["protein-thali"].id, user_id=diner3.id, rating=4, comment="Fast service, patio seating is nice."),
            RestaurantReview(restaurant_id=restro_map["sattvik-jain"].id, user_id=diner2.id, rating=5, comment="Authentic Jain food with verified allergens."),
            RestaurantReview(restaurant_id=restro_map["dakshin-millet"].id, user_id=diner1.id, rating=4, comment="Love the vegan tofu bhurji and garden seating."),
            RestaurantReview(restaurant_id=restro_map["coastal-spice"].id, user_id=diner3.id, rating=5, comment="Breeze deck + Malabar curry is unbeatable."),
            RestaurantReview(restaurant_id=restro_map["punjabi-tandoor"].id, user_id=diner3.id, rating=4, comment="Great smoky tandoori portions."),
            RestaurantReview(restaurant_id=restro_map["green-bowl"].id, user_id=diner1.id, rating=5, comment="Best light high-protein bowls in town."),
            DishReview(dish_id=dish_map["Paneer Bhurji Bowl"].id, user_id=diner1.id, rating=5, comment="Rich, filling, and easy to drop butter."),
            DishReview(dish_id=dish_map["Grilled Chicken Tikka Bowl"].id, user_id=diner3.id, rating=5, comment="Best high-protein bowl on the menu."),
            DishReview(dish_id=dish_map["Jain Palak Paneer"].id, user_id=diner2.id, rating=5, comment="Creamy spinach without onion or garlic."),
            DishReview(dish_id=dish_map["Tofu Bhurji (Vegan)"].id, user_id=diner1.id, rating=4, comment="Well-spiced plant protein option."),
            DishReview(dish_id=dish_map["Malabar Fish Curry & Brown Rice"].id, user_id=diner3.id, rating=5, comment="Fresh coconut flavor and lean protein."),
            DishReview(dish_id=dish_map["Quinoa & Tofu Power Bowl"].id, user_id=diner1.id, rating=5, comment="Super filling without feeling heavy."),
        ]
    )

    db.commit()
    return None


if __name__ == "__main__":
    with SessionLocal() as session:
        seed_db(session)
        print(
            f"Seeded {len(RESTAURANTS_DATA)} restaurants, {len(INGREDIENTS_DATA)} ingredients, "
            f"{len(DISHES_DATA)} dishes, and distinct floor plans."
        )
