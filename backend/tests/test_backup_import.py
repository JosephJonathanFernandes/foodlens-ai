"""Backup import + static image serving tests (requires the API on port 8000)."""

import io
import json
import time
import urllib.error
import urllib.request

from PIL import Image

BASE = "http://localhost:8000"
SRC = f"imp_src_{int(time.time())}"
DST = f"imp_dst_{int(time.time())}"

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


def req(method, path, data=None, files=None):
    headers, body = {}, None
    if files:
        boundary = "----IB"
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
        resp = urllib.request.urlopen(r, timeout=30)
        raw = resp.read()
        return resp.status, (json.loads(raw) if raw and resp.headers.get("content-type", "").startswith("application/json") else raw)
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, {"_raw": raw[:200]}


print("=" * 60)
print("BACKUP IMPORT + IMAGE SERVING TESTS")
print("=" * 60)

print("\n[seed source user]")
req("POST", "/api/user/users", {"id": SRC, "name": "Source"})
req("PUT", f"/api/user/users/{SRC}/dietary", {"user_id": SRC, "is_vegan": True})
req("POST", "/api/pantry/items", {"user_id": SRC, "name": "Rice", "quantity": 2, "unit": "kg"})
req("POST", "/api/shopping", {"user_id": SRC, "product_name": "Milk", "quantity": 1})
req("POST", "/api/expiry", {"user_id": SRC, "product_name": "Yogurt", "expiry_date": "2027-02-01"})
req("POST", "/api/diary/entries", {"user_id": SRC, "product_name": "Oats", "calories": 150})
req("POST", f"/api/user/users/{SRC}/favorites", {"user_id": SRC, "product_name": "Fav"})
req("POST", "/api/mealplan", {"user_id": SRC, "plan_date": "2026-12-22", "recipe_name": "Khichdi"})

print("\n[export]")
st, exp = req("GET", f"/api/user/users/{SRC}/export")
check(st == 200 and exp.get("user_id") == SRC, "export ok")
check(len(exp["data"]["pantry"]) >= 1, "export has pantry")
check(len(exp["data"]["diary"]) >= 1, "export has diary")
check(len(exp["data"]["favorites"]) >= 1, "export has favorites")
check(len(exp["data"]["meal_plan"]) >= 1, "export has meal plan")

print("\n[import into new user]")
st, imp = req("POST", f"/api/user/users/{DST}/import", exp)
check(st == 200, f"import ok (got {st})")
counts = imp.get("counts", {}) if isinstance(imp, dict) else {}
print(f"    counts: {counts}")
check(counts.get("pantry", 0) >= 1, "imported pantry")
check(counts.get("shopping", 0) >= 1, "imported shopping")
check(counts.get("expiry", 0) >= 1, "imported expiry")
check(counts.get("diary", 0) >= 1, "imported diary")
check(counts.get("favorites", 0) >= 1, "imported favorites")
check(counts.get("meal_plan", 0) >= 1, "imported meal plan")

print("\n[verify imported data]")
st, pantry = req("GET", f"/api/pantry/items?user_id={DST}")
check(st == 200 and len(pantry) >= 1, f"pantry restored ({len(pantry) if isinstance(pantry, list) else '?'})")
st, diary = req("GET", f"/api/diary/entries?user_id={DST}")
check(st == 200 and len(diary) >= 1, f"diary restored ({len(diary) if isinstance(diary, list) else '?'})")
st, prof = req("GET", f"/api/user/users/{DST}/dietary")
check(st == 200 and prof.get("is_vegan") is True, "dietary profile restored")

print("\n[static image serving]")
img = Image.new("RGB", (120, 120), "white")
buf = io.BytesIO()
img.save(buf, format="JPEG")
st, scan = req("POST", "/api/scan/upload", files=[{"name": "x.jpg", "type": "image/jpeg", "data": buf.getvalue()}])
check(st == 200, "upload ok")
scan_id = scan.get("id")
st, rep = req("GET", f"/api/scan/report/{scan_id}")
check(st == 200 and rep["images"], "report has images")
img_url = rep["images"][0].get("url") if rep.get("images") else None
check(bool(img_url) and img_url.startswith("/uploads/"), f"image url present: {img_url}")
if img_url:
    st, served = req("GET", img_url)
    check(st == 200 and isinstance(served, bytes) and len(served) > 0, f"GET {img_url} serves bytes ({len(served) if isinstance(served, bytes) else '?'})")

print()
print(f"Results: {passed} passed, {failed} failed")
if failed:
    raise SystemExit(1)
print("ALL BACKUP IMPORT + IMAGE TESTS PASSED")
