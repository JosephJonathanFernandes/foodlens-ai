"""Tests for extraction-quality enhancements (no server required)."""

import sys
sys.path.insert(0, ".")

from services.text_extraction_service import TextExtractionService
from services.ocr_service import OCRService, OCRResult
from services.ingredient_service import IngredientService
from services.allergen_service import AllergenService
from services.claims_service import ClaimsService

passed = 0
failed = 0


def check(cond, msg):
    global passed, failed
    if cond:
        passed += 1
        print(f"  PASS: {msg}")
    else:
        failed += 1
        print(f"  FAIL: {msg}")


print("=" * 60)
print("ENHANCEMENT TESTS")
print("=" * 60)

# ---- Ingredient splitting ----
print("\n--- Ingredient splitting ---")
svc = TextExtractionService()

raw = "Ingredients: Wheat Flour (52%), Sugar, Palm Oil, Salt and Raising Agents (E500), Contains: Milk"
tokens = svc.split_ingredients(raw)
lowered = [t.lower() for t in tokens]
print(f"    tokens: {tokens}")
check("wheat flour" in lowered, "splits first ingredient")
check("sugar" in lowered, "splits sugar")
check(any("raising agents" in t for t in lowered), "keeps parenthetical additive group")
check(not any(t.startswith("ingredients") for t in lowered), "strips 'Ingredients:' prefix")
check(not any(t.startswith("contains") for t in lowered), "strips 'Contains:' prefix")
check(all("%" not in t for t in tokens), "removes percentages")

# "salt and raising agents" should split on 'and'
check(any(t.lower() == "salt" for t in lowered), "splits 'salt and ...' into salt")

# Dedupe
tokens2 = svc.split_ingredients("Sugar, sugar, SUGAR, salt")
check([t.lower() for t in tokens2].count("sugar") == 1, "de-duplicates case-insensitively")

# Drops non-ingredient lines
tokens3 = svc.split_ingredients("Best before 12/2027\nManufactured by TestCo\nSugar, salt")
lowered3 = [t.lower() for t in tokens3]
check(not any("best before" in t for t in lowered3), "drops date line")
check(not any("manufactured" in t for t in lowered3), "drops manufacturer line")
check("sugar" in lowered3, "keeps real ingredients")

# Empty
check(svc.split_ingredients("") == [], "empty input -> []")

# ---- OCR reading order ----
print("\n--- OCR reading order ---")
# Deliberately out of order: bottom line first, then two top-line regions reversed
regions = [
    OCRResult("worst before", 0.9, (10, 200, 200, 220)),   # bottom
    OCRResult("Milk", 0.9, (150, 10, 250, 30)),            # top-right
    OCRResult("Ingredients:", 0.9, (10, 12, 140, 32)),     # top-left
    OCRResult("Sugar", 0.9, (10, 100, 100, 120)),          # middle
]
ordered = OCRService._sort_reading_order(regions)
texts = [r.text for r in ordered]
print(f"    ordered: {texts}")
check(texts[0] == "Ingredients:", "top-left region first")
check(texts[1] == "Milk", "top-right region second")
check(texts[2] == "Sugar", "middle line third")
check(texts[3] == "worst before", "bottom line last")

check(OCRService._sort_reading_order([]) == [], "empty stays empty")

# ---- Knowledge base expansion ----
print("\n--- Knowledge base ---")
ing = IngredientService()
all_ing = ing.list_all()
check(len(all_ing) >= 45, f"knowledge base has {len(all_ing)} entries (>= 45)")
for probe, expected_id in [("Palm Oil", "palm_oil"), ("Gelatin", "gelatin"), ("Yeast", "yeast"), ("Honey", "honey")]:
    match = ing.match_ingredient(probe)
    check(match is not None and match[0]["id"] == expected_id, f"matches '{probe}'")

# ---- Allergens ----
print("\n--- Allergen coverage ---")
alg = AllergenService()
res = alg.detect("Contains: sulphites, celery")
check("sulphites" in res, "detects sulphites")
check("celery" in res, "detects celery")
res = alg.detect("Ingredients: mussel, lupin flour")
check("molluscs" in res, "detects molluscs")
check("lupin" in res, "detects lupin")

# ---- Claims ----
print("\n--- Claims coverage ---")
cl = ClaimsService()
found = {c["claim"] for c in cl.detect("Gluten free, vegan, high fibre, no preservatives, whole grain")}
for claim in ["gluten_free", "vegan", "high_fibre", "no_preservatives", "whole_grain"]:
    check(claim in found, f"detects claim '{claim}'")

print()
print(f"Results: {passed} passed, {failed} failed")
if failed:
    sys.exit(1)
print("ALL ENHANCEMENT TESTS PASSED")
