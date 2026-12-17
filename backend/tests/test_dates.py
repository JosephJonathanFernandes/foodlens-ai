import sys
sys.path.insert(0, ".")
from services.date_extraction_service import DateExtractionService

svc = DateExtractionService()
passed = failed = 0

def check(cond, msg):
    global passed, failed
    if cond: passed += 1; print(f"  PASS: {msg}")
    else: failed += 1; print(f"  FAIL: {msg}")

print("=" * 60)
print("DATE EXTRACTION TESTS")
print("=" * 60)

# DD/MM/YYYY with keyword
r = svc.extract_expiry("Best Before: 15/03/2027")
check(r["date"] == "2027-03-15", f"DD/MM/YYYY -> {r['date']}")

# ISO
r = svc.extract_expiry("EXP 2027-05-01")
check(r["date"] == "2027-05-01", f"ISO -> {r['date']}")

# Month/year
r = svc.extract_expiry("Best before 05/2027")
check(r["date"] == "2027-05-31", f"MM/YYYY -> {r['date']} (last day)")

# DD MON YYYY
r = svc.extract_expiry("Use by 12 MAR 2028")
check(r["date"] == "2028-03-12", f"DD MON YYYY -> {r['date']}")

# MON YYYY
r = svc.extract_expiry("BBE DEC 2027")
check(r["date"] == "2027-12-31", f"MON YYYY -> {r['date']}")

# 2-digit year
r = svc.extract_expiry("Exp: 15/03/27")
check(r["date"] == "2027-03-15", f"2-digit year -> {r['date']}")

# Manufacturing date should be skipped when no expiry keyword
r = svc.extract_expiry("MFD 05/2026\nIngredients: sugar, salt")
check(r["date"] is None, f"Manufacturing date skipped -> {r['date']}")

# Both mfg and expiry: expiry wins
r = svc.extract_expiry("MFD: 01/2026\nBest Before: 01/2027")
check(r["date"] == "2027-01-31", f"Expiry preferred over mfg -> {r['date']}")

# Relative date -> no concrete date
r = svc.extract_expiry("Best Before: 6 months from packaging")
check(r["date"] is None, f"Relative date not invented -> {r['date']}")

# Empty
r = svc.extract_expiry("")
check(r["date"] is None, "Empty text -> None")

# Invalid date
r = svc.extract_expiry("Best before 31/02/2027")
check(r["date"] is None, f"Invalid date rejected -> {r['date']}")

print(f"\nResults: {passed} passed, {failed} failed")
exit(1 if failed else 0)
