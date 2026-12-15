"""NOVA processing classification tests (no OCR/server required)."""

import sys
sys.path.insert(0, ".")

from services.nova_service import NovaService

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
print("NOVA CLASSIFICATION TESTS")
print("=" * 60)
svc = NovaService()

# Ultra-processed: carbonated drink
r = svc.classify(ingredients_text="carbonated water, sugar, colour (caramel E150d), phosphoric acid, natural flavourings, caffeine")
check(r["nova_group"] == 4, f"Soft drink is ultra-processed (got {r['nova_group']})")
check(len(r["markers"]) > 0, f"Soft drink has markers: {r['markers']}")

# Ultra-processed: packaged snack with additives
r = svc.classify(ingredients_text="wheat flour, palm oil, salt, flavour enhancer (E621), artificial colour")
check(r["nova_group"] == 4, f"Snack with E-numbers is ultra-processed (got {r['nova_group']})")

# Ultra-processed: maltodextrin
r = svc.classify(ingredients_text="sugar, maltodextrin, vegetable oil, salt")
check(r["nova_group"] == 4, f"Maltodextrin product is ultra-processed (got {r['nova_group']})")

# Processed: bread
r = svc.classify(ingredients_text="wheat flour, water, salt, yeast")
check(r["nova_group"] in (3, 4), f"Bread classified (got {r['nova_group']})")

# Additives count forces group 4
r = svc.classify(ingredients_text="water, sugar", additives_count=3)
check(r["nova_group"] == 4, f"3 additives -> group 4 (got {r['nova_group']})")

# No data
r = svc.classify()
check(r["nova_group"] is None, "No text -> unknown group")
check(r["confidence"] == 0, "No text -> 0 confidence")

# Description always present
r = svc.classify(ingredients_text="sugar, maltodextrin")
check("description" in r and len(r["description"]) > 10, "Has description")
check("label" in r, "Has label")

# Complete result shape
for text in ["water, salt", "wheat flour, water", "sugar, maltodextrin, E621"]:
    r = svc.classify(ingredients_text=text)
    check("nova_group" in r and "markers" in r and "confidence" in r, f"Complete result for '{text}'")

print()
print(f"Results: {passed} passed, {failed} failed")
if failed:
    sys.exit(1)
print("ALL NOVA TESTS PASSED")
