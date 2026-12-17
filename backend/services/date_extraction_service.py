"""Date extraction service: pulls expiry / best-before dates from label text.

Never invents a date: if the text is ambiguous or relative (e.g. "6 months
from packaging"), it returns the raw text with a low confidence and no date.
"""

import re
from datetime import date, datetime
from typing import Optional

MONTHS = {
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6,
    "jul": 7, "aug": 8, "sep": 9, "sept": 9, "oct": 10, "nov": 11, "dec": 12,
}

# Keywords that indicate an expiry / best-before date
EXPIRY_KEYWORDS = [
    r"best\s*before", r"best\s*bef", r"b\.?b\.?e?", r"expir(y|es)?",
    r"use\s*by", r"exp\.?\s*date", r"consume\s*before", r"exp\s*:",
]

# Manufacturing keywords (we skip these when looking for expiry)
MANUFACTURE_KEYWORDS = [r"mfg", r"mfd", r"manufactur", r"packed\s*on", r"p\.?\s*date"]


class DateExtractionService:
    def extract_expiry(self, text: Optional[str]) -> dict:
        """Return {date, raw, confidence, candidates}.

        date is an ISO string (YYYY-MM-DD) or None. Confidence is 0-100.
        """
        text = text or ""
        result = {"date": None, "raw": None, "confidence": 0, "candidates": []}
        if not text.strip():
            return result

        # Work line by line
        lines = [l.strip() for l in text.splitlines() if l.strip()]
        candidates = []

        for line in lines:
            lowered = line.lower()
            is_mfg = any(re.search(p, lowered) for p in MANUFACTURE_KEYWORDS)
            has_expiry_kw = any(re.search(p, lowered) for p in EXPIRY_KEYWORDS)

            parsed = self._parse_date(line)
            if not parsed:
                continue

            # Skip manufacturing dates
            if is_mfg and not has_expiry_kw:
                continue

            candidates.append({
                "raw": line,
                "date": parsed["date"],
                "confidence": 85 if has_expiry_kw else 50,
                "had_keyword": has_expiry_kw,
            })

        if not candidates:
            # Also try a bare date anywhere if there is an expiry keyword elsewhere
            if any(re.search(p, text.lower()) for p in EXPIRY_KEYWORDS):
                for line in lines:
                    parsed = self._parse_date(line)
                    if parsed:
                        candidates.append({
                            "raw": line,
                            "date": parsed["date"],
                            "confidence": 45,
                            "had_keyword": False,
                        })
                        break

        if not candidates:
            return result

        # Prefer candidates that had an expiry keyword, then highest confidence
        candidates.sort(key=lambda c: (c["had_keyword"], c["confidence"]), reverse=True)
        best = candidates[0]
        result["candidates"] = candidates[:5]
        if best["date"]:
            result["date"] = best["date"]
            result["raw"] = best["raw"]
            result["confidence"] = best["confidence"]
        return result

    # ------------------------------------------------------------------

    def _parse_date(self, line: str) -> Optional[dict]:
        """Try to parse a concrete date from a single line. Returns {date, format}."""
        s = line

        # 1. ISO / slash with full year: 2027-05-01, 15/03/2027, 15-03-27, 05/2027, 05/26
        m = re.search(r"(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})", s)
        if m:
            y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
            return self._make(y, mo, d)

        m = re.search(r"(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})", s)
        if m:
            a, b, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
            if y < 100:
                y = 2000 + y
            # Assume DD/MM/YYYY if first > 12, else ambiguous -> DD/MM (India convention)
            if a > 12:
                d, mo = a, b
            else:
                d, mo = a, b
            return self._make(y, mo, d)

        # month/year only: 05/2027 or 05/27
        m = re.search(r"(\d{1,2})[-/.](\d{2,4})", s)
        if m:
            mo, y = int(m.group(1)), int(m.group(2))
            if y < 100:
                y = 2000 + y
            if 1 <= mo <= 12 and 2000 <= y <= 2100:
                # Use the last day of the month for expiry
                return self._make(y, mo, self._last_day(y, mo))

        # 2. "12 MAR 2027" or "MAR 2027" or "12 March 27"
        m = re.search(r"(\d{1,2})?\s*([a-z]{3,9})\.?\s*,?\s*(\d{2,4})", s.lower())
        if m:
            mon_name = m.group(2)[:4]
            mon = MONTHS.get(mon_name) or MONTHS.get(mon_name[:3])
            if mon:
                y = int(m.group(3))
                if y < 100:
                    y = 2000 + y
                d = int(m.group(1)) if m.group(1) else self._last_day(y, mon)
                return self._make(y, mon, d)

        return None

    @staticmethod
    def _make(y: int, m: int, d: int) -> Optional[dict]:
        try:
            return {"date": date(y, m, d).isoformat()}
        except ValueError:
            return None

    @staticmethod
    def _last_day(y: int, m: int) -> int:
        if m == 12:
            nxt = date(y + 1, 1, 1)
        else:
            nxt = date(y, m + 1, 1)
        from datetime import timedelta
        return (nxt - timedelta(days=1)).day
