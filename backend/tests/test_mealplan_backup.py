"""Meal planner + data export tests (requires the API server on port 8000)."""

import json
import time
import urllib.error
import urllib.request
from datetime import date, timedelta

BASE = "http://localhost:8000"
UID = f"meal_{int(time.time())}"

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


def req(method, path, data=None):
    headers, body = {}, None
    if isinstance(data, dict):
        body = json.dumps(data).encode()
        headers["Content-Type"] = "application/json"
    r = urllib.request.Request(BASE + path, data=body, headers=headers, method=method)
    try:
        resp = urllib.request.urlopen(r, timeout=30)
        raw = resp.read().decode()
        return resp.status, json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, {"_raw": raw[:200]}


print("=" * 60)
print("MEAL PLANNER + EXPORT TESTS")
print("=" * 60)

req("POST", "/api/user/users", {"id": UID, "name": "Meal User"})

# Seed pantry so recipes resolve
for name in ["Rice", "Moong Dal", "Turmeric", "Salt", "Ghee", "Cumin"]:
    req("POST", "/api/pantry/items", {"user_id": UID, "name": name, "quantity": 1, "unit": "pcs"})

week_start = date.today().isoformat()

print("\n[meal plan]")
st, e1 = req("POST", "/api/mealplan", {
    "user_id": UID, "plan_date": week_start, "meal_type": "lunch",
    "recipe_id": "khichdi", "recipe_name": "Moong Dal Khichdi",
})
check(st == 200 and e1.get("recipe_name") == "Moong Dal Khichdi", f"POST /mealplan (got {st})")

st, e2 = req("POST", "/api/mealplan", {
    "user_id": UID, "plan_date": week_start, "meal_type": "dinner",
    "recipe_id": "tomato_rice", "recipe_name": "Tomato Rice",
})
check(st == 200, "POST second entry")

st, week = req("GET", f"/api/mealplan?user_id={UID}&week_start={week_start}")
check(st == 200, "GET /mealplan")
check(len(week.get("days", [])) == 7, "week has 7 days")
day0 = week["days"][0]
check(len(day0["entries"]) == 2, f"first day has 2 entries (got {len(day0['entries'])})")

st, sl = req("GET", f"/api/mealplan/shopping-list?user_id={UID}&week_start={week_start}")
check(st == 200 and isinstance(sl, list), f"GET /mealplan/shopping-list ({len(sl) if isinstance(sl, list) else '?'} items)")
# Khichdi needs Rice, Moong Dal, Ghee, Turmeric, Salt, Cumin (all in pantry) -> few missing
# Tomato Rice needs Tomato, Onion, Mustard Seeds, Oil -> missing
names = [i["name"] for i in sl] if isinstance(sl, list) else []
check(any("Tomato" in n for n in names), f"shopping list includes missing Tomato ({names[:5]})")

st, _ = req("DELETE", f"/api/mealplan/{e1['id']}")
check(st == 200, "DELETE /mealplan/{id}")

st, week = req("GET", f"/api/mealplan?user_id={UID}&week_start={week_start}")
check(len(week["days"][0]["entries"]) == 1, "entry removed")

print("\n[export]")
st, ex = req("GET", f"/api/user/users/{UID}/export")
check(st == 200, f"GET /users/{{id}}/export (got {st})")
check(ex.get("user_id") == UID, "export has user_id")
check("exported_at" in ex, "export has timestamp")
d = ex.get("data", {})
check(d.get("user", {}).get("id") == UID, "export data has user")
check(isinstance(d.get("pantry"), list) and len(d["pantry"]) >= 6, "export includes pantry")
check(isinstance(d.get("meal_plan"), list) and len(d["meal_plan"]) >= 1, "export includes meal plan")

st, _ = req("GET", "/api/user/users/nonexistent/export")
check(st == 404, "export unknown user -> 404")

print()
print(f"Results: {passed} passed, {failed} failed")
if failed:
    raise SystemExit(1)
print("ALL MEALPLAN + EXPORT TESTS PASSED")
