"""NutriGraphAPI provider tests using mocked JSON fixtures (no live API calls)."""

import sys
sys.path.insert(0, ".")

from services.nutrigraph_service import (
    NutriGraphService,
    normalize_barcode,
    clear_cache,
)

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


# Fixture shaped like the documented scraped_data / analysed_data split.
FIXTURE = {
    "barcode": "039978009579",
    "scraped_data": {
        "product_name": "Organic Tomato Ketchup",
        "brands": "ExampleBrand",
        "quantity": "500g",
        "ingredients_text": "Tomatoes, sugar, salt, vinegar.",
        "allergens": ["en:milk", "en:soybeans"],
        "nutriments": {
            "energy-kcal_100g": 120,
            "sugars_100g": 25,
            "salt_100g": 1.2,
            "proteins_100g": 1.2,
        },
    },
    "analysed_data": {
        "nova_group": 4,
        "nutriscore_grade": "c",
        "ecoscore_grade": "b",
        "dietary_preference": "vegetarian",
        "allergens_qualified": [
            {"allergen": "milk", "source": "ai_inferred", "confidence": 0.6},
            {"allergen": "peanuts", "source": "cross_contamination", "confidence": 0.4},
        ],
    },
}

SEARCH_FIXTURE = {
    "results": [
        {"barcode": "111", "scraped_data": {"product_name": "Item One", "brands": "A"}},
        {"barcode": "222", "scraped_data": {"product_name": "Item Two", "brands": "B"}},
    ]
}


def make_service():
    svc = NutriGraphService(api_key="test-key", base_url="https://api.nutrigraphapi.com")
    svc.enabled = True
    svc.api_key = "test-key"
    svc.ttl_seconds = 3600
    return svc


print("=" * 60)
print("NUTRIGRAPH PROVIDER TESTS (mocked)")
print("=" * 60)

# ---- Barcode normalization ----
print("\n--- Normalization ---")
check(normalize_barcode(" 039 978-009 579 ") == "039978009579", "strips spaces and hyphens")
check(normalize_barcode(None) == "", "None -> empty")
check(normalize_barcode("3017620422003") == "3017620422003", "plain barcode unchanged")

# ---- Enabled gating ----
print("\n--- Enabled gating ---")
svc = NutriGraphService(api_key="", base_url="x")
svc.enabled = False
check(svc.is_enabled() is False, "disabled without flag/key")
check(svc.fetch_product("123") is None, "disabled provider returns None")

svc2 = make_service()
check(svc2.is_enabled() is True, "enabled with flag + key")

# ---- Fetch + mapping ----
print("\n--- Fetch & mapping ---")
clear_cache()
svc = make_service()
calls = {"n": 0}


def fake_ok(path, params):
    calls["n"] += 1
    assert path == "/v1/fetch"
    assert params == {"barcode": "039978009579"}
    return 200, FIXTURE


svc._http_get = fake_ok
product = svc.fetch_product("039 978-009 579")

check(product is not None, "fetch returns product")
check(product["product_name"] == "Organic Tomato Ketchup", "maps product_name")
check(product["brand"] == "ExampleBrand", "maps brand")
check(product["source"] == "nutrigraph", "source is nutrigraph")
check(product["attribution"] == "Data by NutriGraphAPI", "has attribution")
check(product["nova_group"] == 4, "maps nova_group")
check(product["nutriscore_grade"] == "c", "maps nutriscore")
check(product["ecoscore_grade"] == "b", "maps ecoscore")
check(product["dietary_preference"] == "vegetarian", "maps dietary preference")
check(product["nutriments"]["sugars_100g"] == 25, "maps nutriments")

# ---- Dual-layer allergens ----
print("\n--- Dual-layer allergens ---")
check(product["allergens"] == ["milk", "soybeans"], f"stated allergens (got {product['allergens']})")
inferred_names = [a["allergen"] for a in product["allergens_inferred"]]
check("milk" in inferred_names and "peanuts" in inferred_names, "inferred allergens kept separately")
milk_inferred = next(a for a in product["allergens_inferred"] if a["allergen"] == "milk")
check(milk_inferred["source"] == "ai_inferred", "inferred source preserved")
peanut_inferred = next(a for a in product["allergens_inferred"] if a["allergen"] == "peanuts")
check(peanut_inferred["source"] == "cross_contamination", "cross-contamination source preserved")
check(set(product["may_contain"]) == {"milk", "peanuts"}, "may_contain derived from inferred")

# ---- TTL cache ----
print("\n--- TTL cache ---")
before = calls["n"]
svc.fetch_product("039978009579")
check(calls["n"] == before, "second fetch served from cache (no HTTP call)")

# Expire the cache by setting TTL to 0 then clearing timing
clear_cache()
svc.fetch_product("039978009579")
check(calls["n"] == before + 1, "after cache clear, HTTP called again")

# ---- Graceful failure / fallback ----
print("\n--- Graceful failure ---")
clear_cache()
svc404 = make_service()
svc404._http_get = lambda path, params: (404, {"detail": "not found"})
check(svc404.fetch_product("0000000000000") is None, "404 -> None (fall back)")

clear_cache()
svc429 = make_service()
svc429._http_get = lambda path, params: (429, {"detail": "rate limited"})
check(svc429.fetch_product("123") is None, "429 -> None (fall back)")

clear_cache()
svc500 = make_service()
svc500._http_get = lambda path, params: (500, None)
check(svc500.fetch_product("123") is None, "500 -> None (fall back)")

clear_cache()
svcerr = make_service()


def boom(path, params):
    raise TimeoutError("network timeout")


svcerr._http_get = boom
check(svcerr.fetch_product("123") is None, "network error -> None (fall back)")

# ---- Search ----
print("\n--- Search ---")
clear_cache()
svc = make_service()
svc._http_get = lambda path, params: (200, SEARCH_FIXTURE) if path == "/v1/search" else (404, None)
results = svc.search("ketchup")
check(len(results) == 2, f"search returns 2 items (got {len(results)})")
check(results[0]["product_name"] == "Item One", "search maps product_name")
check(results[0]["source"] == "nutrigraph", "search item source")
check(results[0]["attribution"] == "Data by NutriGraphAPI", "search item attribution")

# Search failure
clear_cache()
svc_bad = make_service()
svc_bad._http_get = lambda path, params: (500, None)
check(svc_bad.search("x") == [], "search failure -> empty list")

# ---- Real documented schema (v1.0) ----
print("\n--- Real documented schema ---")

REAL_FIXTURE = {
    "gtin_barcode": "4006381333931",
    "scraped_data": {"product_name": "Crunchy Peanut Butter"},
    "analysed_data": {
        "generalData": {"upc12": "4006381333931", "brandName": "TestBrand", "category": "Spreads"},
        "additionalInfo": {
            "nova_group": "3",
            "nutriscore_grade": "D",
            "ecoscore": "C",
            "dietary_preference": {"Vegan": True, "Vegetarian": True},
        },
        "npiFoodPackagesAllergensIntolerances": {
            "peanutsQualified": "Contains peanuts",
            "dairyQualified": "May contain milk",
            "glutenQualified": "Gluten-free",
        },
        "food_safety_labels": {"Carcinogenic": False, "ProductRecalls": False},
        "nutritionalInformation": {
            "stated": {
                "macronutrients": [
                    {"name": "Energy", "value": 600},
                    {"name": "Protein", "value": 25},
                    {"name": "Sodium", "value": 400},
                    {"name": "Sugars", "value": 10},
                ]
            },
            "qualified": {"macronutrients": []},
        },
    },
}

clear_cache()
svc_real = make_service()
svc_real._http_get = lambda path, params: (200, REAL_FIXTURE)
p = svc_real.fetch_product("4006381333931")

check(p["product_name"] == "Crunchy Peanut Butter", "real: product_name from scraped_data")
check(p["brand"] == "TestBrand", "real: brand from generalData.brandName")
check(p["nova_group"] == 3, "real: nova from additionalInfo")
check(p["nutriscore_grade"] == "D", "real: nutriscore from additionalInfo")
check(p["ecoscore_grade"] == "C", "real: ecoscore from additionalInfo")
check(p["barcode"] == "4006381333931", "real: barcode from gtin_barcode")
check("peanuts" in p["allergens"], "real: confirmed allergen peanuts")
check("dairy" in p["may_contain"], "real: inferred allergen dairy")
check(p["nutriments"].get("sodium") == 400, "real: nutrition parsed from macronutrient array")
check(p["dietary_preference"]["Vegan"] is True, "real: dietary preference preserved")

clear_cache()
print()
print(f"Results: {passed} passed, {failed} failed")
if failed:
    sys.exit(1)
print("ALL NUTRIGRAPH TESTS PASSED")
