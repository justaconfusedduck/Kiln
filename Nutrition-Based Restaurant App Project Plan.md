# Nutrition-Based Restaurant App: Project Plan

Draft for discussion · 24 December 2026

## The problem

Diners may know what they want nutritionally, but can’t tell which dishes on a menu will give it to them. We want to suggest meals that fit their diet, nutrient goals and budget, and explain why.

## What we want to do

Design for the diner first, while keeping menu and recipe editing easy for the restaurant.

- Browse a menu with portion sizes and estimated nutrients
- Set hard rules (allergens, vegetarian, budget) and preferences (high protein, lighter, spicy)
- Get meal suggestions with reasons
- Customise dishes and see nutrients and price update

## What can be done

| Stage | Scope | Done when |
| --- | --- | --- |
| 1. First version | One restaurant or canteen, about 30 dishes; diet, protein and budget filters; suggested meal with reasons | No suggestion breaks a hard rule |
| 2. Customisation | Half portions, ingredient removal, restaurant menu editor | Nutrients and price recalculate correctly |
| 3. Booking | Table layout, time slots, dining duration | No double bookings under concurrent requests |
| 4. History | Order history and rule-based recommendations | Compared against showing popular dishes |

Reviews are left out for now, as they add work but little interview value.

## How it could work

- Store nutrients per ingredient and calculate each dish from its recipe
- Check all small dish combinations and score them; use an optimisation solver only if this gets too slow
- Apply hard rules first, then let preferences and history affect ranking
- Keep old orders unchanged when a recipe changes

## Our thoughts

The meal builder is what makes this stand out, so it should get most of the effort. Without it, this is another food ordering app.

The biggest risk is data. Restaurants may not have exact recipes or nutrient values. We would first ask a local restaurant or canteen for data, and otherwise build sample recipes using the Indian Food Composition Tables.

Nutrient values are estimates and should be labelled so. Allergen information must be confirmed by the restaurant, never guessed by AI.

## How we will know it works

- Automated tests show that hard rules are never broken
- A few people choose meals with and without the builder; we compare time taken and goal fit
- When nothing fits, the app says so and shows which preference the closest option misses

## Open questions

- Which restaurant or canteen can we approach?
- What tech stack will we use?
- How much time do we have?
