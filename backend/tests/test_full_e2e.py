"""Full end-to-end test: exercises every API router through the real pipeline.

Requires the backend running at http://localhost:8000.
Run:  python tests/test_full_e2e.py
"""

import io
import json
import time
import urllib.request
import urllib.error
from datetime import date, timedelta

from PIL import Image, ImageDraw, ImageFont

BASE = "http://localhost:8000"
UID = f"e2e_{int(time.time())}"

passed = 0
failed = 0
failures = []


def check(cond, msg):
    global passed, failed
    if cond:
        passed += 1
        print(f"  PASS: {msg}")
    else:
        failed += 1
        failures.append(msg)
        print(f"  FAIL: {msg}")


def req(method, path, data=None, files=None):
    headers = {}
    body = None
    if files:
        boundary = "----E2EBoundary"
        body = b""
        for f in files:
            body += f"--{boundary}\r\n".encode()
            body += f'Content-Disposition: form-data; name="files"; filename="{f["name"]}"\r\n'.encode()
            body += f"Content-Type: {f['type']}\r\n\r\n".encode()
            body += f["data"] + b"\r\n"
        body += f"--{boundary}--\r\n".encode()
        headers["Content-Type"] = f"multipart/form-data; boundary={boundary}"
    elif isinstance(data, dict):
        body = json.dumps(data).encode()
        headers["Content-Type"] = "application/json"
    r = urllib.request.Request(BASE + path, data=body, headers=headers, method=method)
    try:
        resp = urllib.request.urlopen(r, timeout=120)
        raw = resp.read().decode()
        return resp.status, json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, {"_raw": raw[:300]}


def make_label(lines, size=(1000, 1400)):
    img = Image.new("RGB", size, "white")
    d = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("arial.ttf", 32)
    except Exception:
        font = ImageFont.load_default()
    y = 40
    for line in lines:
        d.text((40, y), line, fill="black", font=font)
        y += 52
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=95)
    return buf.getvalue()


LABEL_A = make_label([
    "TestCo Biscuits",
    "Brand: TestCo Foods",
    "Net Wt 100g",
    "Ingredients: Wheat Flour, Sugar, Salt, Sodium Benzoate (INS 211)",
    "Nutrition Information per 100g:",
    "Energy 350 kcal",
    "Protein 6g",
    "Total Fat 12g",
    "Total Sugars 20g",
    "Sodium 300mg",
    "Contains: Wheat, Milk",
    "May contain: Peanuts",
    "Best Before: 15/03/2027",
    "FSSAI Licence: 10012345678901234",
    "100% Vegetarian",
    "Store in a cool dry place",
    "Manufactured by TestCo Foods Pvt Ltd",
    "Customer Care: 1800-123-4567",
])

LABEL_B = make_label([
    "OtherSnack Chips",
    "Brand: OtherCo",
    "Ingredients: Potato, Salt, Palm Oil",
    "Energy 500 kcal",
    "Sodium 600mg",
])


print("=" * 64)
print(f"FULL END-TO-END TEST  (user {UID})")
print("=" * 64)

# ---------------- HEALTH ----------------
print("\n[health]")
st, body = req("GET", "/api/health")
check(st == 200 and body.get("status") == "ok", "GET /api/health")

# ---------------- USER ----------------
print("\n[user]")
st, u = req("POST", "/api/user/users", {"id": UID, "name": "E2E User", "language": "en"})
check(st == 200 and u.get("id") == UID, "POST /api/user/users")
st, u = req("GET", f"/api/user/users/{UID}")
check(st == 200 and u.get("name") == "E2E User", "GET /api/user/users/{id}")
st, u = req("PUT", f"/api/user/users/{UID}", {"id": UID, "name": "E2E Renamed", "language": "mr"})
check(st == 200 and u.get("name") == "E2E Renamed", "PUT /api/user/users/{id}")

# ---------------- DIETARY ----------------
print("\n[dietary]")
st, dp = req("PUT", f"/api/user/users/{UID}/dietary", {
    "user_id": UID, "avoid_milk": True, "avoid_peanuts": True,
    "is_vegan": True, "is_low_sugar": True,
})
check(st == 200 and dp.get("avoid_milk") is True, "PUT /dietary (avoid_milk)")
st, dp = req("GET", f"/api/user/users/{UID}/dietary")
check(st == 200 and dp.get("is_vegan") is True, "GET /dietary (is_vegan)")

# ---------------- SCAN UPLOAD / PROCESS ----------------
print("\n[scan]")
st, scanA = req("POST", "/api/scan/upload", files=[
    {"name": "a_front.jpg", "type": "image/jpeg", "data": LABEL_A},
    {"name": "a_back.jpg", "type": "image/jpeg", "data": LABEL_A},
])
check(st == 200 and len(scanA.get("images", [])) == 2, "POST /scan/upload (multi-image)")
scanA_id = scanA.get("id")

st, proc = req("POST", "/api/scan/process", {"scan_id": scanA_id, "language": "en", "user_id": UID})
check(st == 200 and proc.get("status") == "completed", "POST /scan/process")

st, got = req("GET", f"/api/scan/{scanA_id}")
check(st == 200 and got.get("id") == scanA_id, "GET /scan/{id}")
ocr_total = sum(len(i.get("ocr_results", [])) for i in got.get("images", []))
check(ocr_total > 0, f"OCR produced text regions ({ocr_total})")

st, ocr = req("GET", f"/api/scan/{scanA_id}/ocr")
check(st == 200 and isinstance(ocr, list), "GET /scan/{id}/ocr")

st, ings = req("GET", f"/api/scan/{scanA_id}/ingredients")
check(st == 200 and isinstance(ings, list), f"GET /scan/{{id}}/ingredients ({len(ings) if isinstance(ings,list) else '?'})")
st, nut = req("GET", f"/api/scan/{scanA_id}/nutrition")
check(st == 200 and isinstance(nut, list), f"GET /scan/{{id}}/nutrition ({len(nut) if isinstance(nut,list) else '?'})")
st, alls = req("GET", f"/api/scan/{scanA_id}/allergens")
check(st == 200 and isinstance(alls, list), f"GET /scan/{{id}}/allergens ({len(alls) if isinstance(alls,list) else '?'})")
st, cl = req("GET", f"/api/scan/{scanA_id}/claims")
check(st == 200 and isinstance(cl, list), "GET /scan/{id}/claims")

st, rep = req("GET", f"/api/scan/report/{scanA_id}")
check(st == 200 and "nova" in rep and "compliance" in rep and "dates" in rep,
      "GET /scan/report/{id} (nova + compliance + dates)")
if st == 200:
    print(f"    NOVA={rep.get('nova',{}).get('nova_group')}  compliance={rep.get('compliance',{}).get('completeness_percent')}%  date={rep.get('dates',{}).get('date')}")

st, tr = req("POST", f"/api/scan/translate/report?scan_id={scanA_id}&target_language=hi")
check(st == 200 and tr.get("language") == "hi", "POST /scan/translate/report")

st, exp = req("POST", f"/api/scan/{scanA_id}/add-expiry?user_id={UID}")
check(st in (200, 422), f"POST /scan/{{id}}/add-expiry ({st})")

# second scan for compare
st, scanB = req("POST", "/api/scan/upload", files=[{"name": "b.jpg", "type": "image/jpeg", "data": LABEL_B}])
scanB_id = scanB.get("id")
req("POST", "/api/scan/process", {"scan_id": scanB_id, "language": "en", "user_id": UID})

st, hist = req("GET", "/api/scan/history")
check(st == 200 and isinstance(hist, list) and len(hist) >= 2, f"GET /scan/history ({len(hist) if isinstance(hist,list) else '?'})")

# ---------------- TRANSLATE ----------------
print("\n[translate]")
st, t = req("POST", "/api/translate", {"text": "Sodium Benzoate is a preservative.", "target_language": "mr", "source_language": "en"})
check(st == 200 and t.get("target_language") == "mr", "POST /translate")

# ---------------- COMPARE ----------------
print("\n[compare]")
st, cmp = req("POST", "/api/compare", {"scan_id_a": scanA_id, "scan_id_b": scanB_id})
check(st == 200 and "comparison" in cmp, "POST /compare")
if st == 200:
    c = cmp["comparison"]
    check("nutrition" in c and "trade_offs" in c, "compare has nutrition + trade_offs")

# ---------------- INGREDIENTS KB ----------------
print("\n[ingredients]")
st, s = req("GET", "/api/ingredients/search?q=sodium")
check(st == 200 and len(s) >= 1, f"GET /ingredients/search ({len(s) if isinstance(s,list) else '?'})")
st, allkb = req("GET", "/api/ingredients/all?limit=100")
check(st == 200 and len(allkb) >= 20, f"GET /ingredients/all ({len(allkb) if isinstance(allkb,list) else '?'})")
st, one = req("GET", "/api/ingredients/sodium_benzoate")
check(st == 200 and one.get("ins_number") == "211", "GET /ingredients/{id}")
st, none = req("GET", "/api/ingredients/does_not_exist")
check(none is not None and st == 404, "GET /ingredients/{id} 404")

# ---------------- PRODUCT ----------------
print("\n[product]")
st, p = req("POST", "/api/product/products", {"barcode": "9990001112223", "product_name": "Local Test Product", "brand": "LocalCo"})
check(st == 200 and p.get("product_name") == "Local Test Product", "POST /product/products")
pid = p.get("id")
st, p2 = req("GET", f"/api/product/products/{pid}")
check(st == 200, "GET /product/products/{id}")
st, p3 = req("GET", "/api/product/products/barcode/9990001112223")
check(st == 200, "GET /product/products/barcode/{barcode}")
st, sr = req("GET", "/api/product/products/search?q=Local")
check(st == 200 and isinstance(sr, list), "GET /product/products/search")
st, lk = req("GET", "/api/product/lookup/3017620422003")
check(st == 200 and lk.get("found") is True, "GET /product/lookup/{barcode} (Open Food Facts)")
if st == 200:
    print(f"    {lk.get('product',{}).get('product_name')}  NOVA={lk.get('nova',{}).get('nova_group')}")
st, off = req("GET", "/api/product/search-off?q=maggi&limit=3")
check(st == 200 and "results" in off, "GET /product/search-off")
st, sub = req("GET", f"/api/product/products/{pid}/suggest-substitutions?user_id={UID}")
check(st == 200 and isinstance(sub, list), "GET /product/products/{id}/suggest-substitutions")

# ---------------- SHOPPING ----------------
print("\n[shopping]")
st, sh = req("POST", "/api/shopping", {"user_id": UID, "product_name": "Milk", "quantity": 2, "unit": "l"})
check(st == 200 and sh.get("product_name") == "Milk", "POST /shopping")
sh_id = sh.get("id")
st, shl = req("GET", f"/api/shopping?user_id={UID}")
check(st == 200 and len(shl) >= 1, "GET /shopping")
st, sht = req("POST", f"/api/shopping/{sh_id}/toggle")
check(st == 200 and sht.get("purchased") is True, "POST /shopping/{id}/toggle")
st, shu = req("PUT", f"/api/shopping/{sh_id}", {"priority": "high"})
check(st == 200 and shu.get("priority") == "high", "PUT /shopping/{id}")
st, shf = req("POST", f"/api/shopping/from-scan?user_id={UID}&scan_id={scanA_id}")
check(st == 200, "POST /shopping/from-scan")
st, shd = req("DELETE", f"/api/shopping/{sh_id}")
check(st == 200, "DELETE /shopping/{id}")

# ---------------- EXPIRY ----------------
print("\n[expiry]")
exp_date = (date.today() + timedelta(days=2)).isoformat()
st, ex = req("POST", "/api/expiry", {"user_id": UID, "product_name": "Yogurt", "expiry_date": exp_date})
check(st == 200 and ex.get("days_remaining") == 2, "POST /expiry (days_remaining)")
ex_id = ex.get("id")
st, exl = req("GET", f"/api/expiry?user_id={UID}")
check(st == 200 and len(exl) >= 1, "GET /expiry")
st, exso = req("GET", f"/api/expiry/expiring-soon?user_id={UID}&days=3")
check(st == 200 and isinstance(exso, list), "GET /expiry/expiring-soon")
st, exu = req("PUT", f"/api/expiry/{ex_id}", {"product_name": "Yogurt2"})
check(st == 200 and exu.get("product_name") == "Yogurt2", "PUT /expiry/{id}")
st, exs = req("POST", f"/api/expiry/from-scan?user_id={UID}&scan_id={scanA_id}&expiry_date={(date.today()+timedelta(days=30)).isoformat()}")
check(st == 200, "POST /expiry/from-scan")
st, exd = req("DELETE", f"/api/expiry/{ex_id}")
check(st == 200, "DELETE /expiry/{id}")

# ---------------- DIARY ----------------
print("\n[diary]")
st, ent = req("POST", "/api/diary/entries", {"user_id": UID, "product_name": "Oats", "meal_type": "breakfast", "calories": 150, "sugar_g": 1, "protein_g": 5})
check(st == 200, "POST /diary/entries")
ent_id = ent.get("id")
st, entries = req("GET", f"/api/diary/entries?user_id={UID}")
check(st == 200 and len(entries) >= 1, "GET /diary/entries")
st, summ = req("GET", f"/api/diary/summary?user_id={UID}")
check(st == 200 and "totals" in summ and "percent_of_goal" in summ, "GET /diary/summary")
st, goals = req("PUT", "/api/diary/goals", {"user_id": UID, "calories": 2000, "sugar_g": 50})
check(st == 200 and goals.get("calories") == 2000, "PUT /diary/goals")
st, goals = req("GET", f"/api/diary/goals?user_id={UID}")
check(st == 200 and goals.get("calories") == 2000, "GET /diary/goals")
st, wk = req("GET", f"/api/diary/weekly?user_id={UID}")
check(st == 200 and len(wk.get("days", [])) == 7, "GET /diary/weekly")
st, sk = req("GET", f"/api/diary/streak?user_id={UID}")
check(st == 200 and "streak" in sk, "GET /diary/streak")
st, dfs = req("POST", f"/api/diary/from-scan?user_id={UID}&scan_id={scanA_id}&meal_type=snack")
check(st == 200, "POST /diary/from-scan")
st, ddel = req("DELETE", f"/api/diary/entries/{ent_id}")
check(st == 200, "DELETE /diary/entries/{id}")

# ---------------- PANTRY ----------------
print("\n[pantry]")
for name in ["Rice", "Moong Dal", "Turmeric", "Salt", "Ghee"]:
    req("POST", "/api/pantry/items", {"user_id": UID, "name": name, "quantity": 1, "unit": "pcs"})
st, pitems = req("GET", f"/api/pantry/items?user_id={UID}")
check(st == 200 and len(pitems) >= 5, f"POST+GET /pantry/items ({len(pitems) if isinstance(pitems,list) else '?'})")
pitem_id = pitems[0]["id"]
st, pup = req("PUT", f"/api/pantry/items/{pitem_id}", {"quantity": 3})
check(st == 200 and pup.get("quantity") == 3, "PUT /pantry/items/{id}")
st, recs = req("GET", f"/api/pantry/recipes?user_id={UID}")
check(st == 200 and isinstance(recs, list), f"GET /pantry/recipes ({len(recs) if isinstance(recs,list) else '?'} recipes)")
st, pfs = req("POST", f"/api/pantry/from-scan?user_id={UID}&scan_id={scanA_id}")
check(st == 200, "POST /pantry/from-scan")
st, pexp = req("GET", f"/api/pantry/expiring?user_id={UID}")
check(st == 200, "GET /pantry/expiring")
st, pdel = req("DELETE", f"/api/pantry/items/{pitem_id}")
check(st == 200, "DELETE /pantry/items/{id}")

# ---------------- PERSONALIZATION ----------------
print("\n[personalization]")
st, pers = req("GET", f"/api/personalization/scans/{scanA_id}/personalized?user_id={UID}")
check(st == 200 and "safety_score" in pers, "GET /personalization/scans/{id}/personalized")
if st == 200:
    print(f"    safety_score={pers.get('safety_score')}  warnings={len(pers.get('warnings', []))}")

# ---------------- FAVORITES ----------------
print("\n[favorites]")
st, fav = req("POST", f"/api/user/users/{UID}/favorites", {"user_id": UID, "product_name": "Favorite Snack", "brand": "FavCo"})
check(st == 200, "POST /users/{id}/favorites")
fav_id = fav.get("id")
st, fl = req("GET", f"/api/user/users/{UID}/favorites")
check(st == 200 and len(fl) >= 1, "GET /users/{id}/favorites")
st, fd = req("DELETE", f"/api/user/users/{UID}/favorites/{fav_id}")
check(st == 200, "DELETE /users/{id}/favorites/{favId}")

# ---------------- USER SCANS + CLEANUP ----------------
print("\n[user scans + cleanup]")
st, us = req("GET", f"/api/user/users/{UID}/scans")
check(st == 200 and isinstance(us, list), f"GET /users/{{id}}/scans ({len(us) if isinstance(us,list) else '?'})")

st, dd = req("DELETE", f"/api/scan/{scanB_id}")
check(st == 200, "DELETE /scan/{id}")
st, du = req("DELETE", f"/api/user/users/{UID}")
check(st == 200, "DELETE /users/{id}")

# ---------------- SUMMARY ----------------
print()
print("=" * 64)
print(f"FULL E2E RESULT:  {passed} passed, {failed} failed")
if failures:
    print("Failures:")
    for f in failures:
        print(f"  - {f}")
print("=" * 64)
raise SystemExit(1 if failed else 0)
