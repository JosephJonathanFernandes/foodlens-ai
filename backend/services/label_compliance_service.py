"""Label compliance service: checks a label against mandatory declarations.

Based on the FSS (Labelling and Display) Regulations, 2020 (India) and common
international best practice. It scans the extracted OCR text for the presence
of each required declaration. It reports present / missing / uncertain and
never claims legal certitude - it is a helpful guide, not a legal opinion.
"""

import re
from typing import Dict, List, Optional


# Each check: key, label, list of regex patterns (any match -> present)
CHECKS = [
    {
        "key": "food_name",
        "label": "Name of the food",
        "patterns": [r"[a-z]{3,}"],
        "hint": "The product name should appear on the label.",
    },
    {
        "key": "ingredients",
        "label": "List of ingredients",
        "patterns": [r"ingredients?\s*[:\-]"],
        "hint": "Look for an 'Ingredients:' section.",
    },
    {
        "key": "nutrition",
        "label": "Nutritional information",
        "patterns": [r"nutrition(al)?\s+(information|facts)", r"\benergy\b.*\d", r"\bprotein\b"],
        "hint": "A nutrition table with energy, protein, fat, carbs is required.",
    },
    {
        "key": "allergens",
        "label": "Allergen declaration",
        "patterns": [r"contains?\s*[:\-]", r"allergen", r"may\s+contain"],
        "hint": "Declare common allergens (milk, nuts, wheat, soy, egg).",
    },
    {
        "key": "manufacturer",
        "label": "Manufacturer / marketer name & address",
        "patterns": [r"manufactur", r"packed\s+by", r"marketed\s+by", r"mfg"],
        "hint": "Name and address of manufacturer or marketer.",
    },
    {
        "key": "net_quantity",
        "label": "Net quantity",
        "patterns": [r"net\s*(qty|quantity|weight|wt)", r"\d+\s*(g|kg|ml|l)\b"],
        "hint": "Net weight/volume, e.g. 'Net Wt 100g'.",
    },
    {
        "key": "fssai_licence",
        "label": "FSSAI licence number",
        "patterns": [r"fssai", r"\b1\d{13}\b", r"lic(ence|ense)\s*(no|number)"],
        "hint": "14-digit FSSAI licence number is mandatory in India.",
    },
    {
        "key": "veg_nonveg_logo",
        "label": "Vegetarian / non-vegetarian declaration",
        "patterns": [r"veg(etarian)?", r"non[\-\s]?veg", r"100%\s*vegetarian"],
        "hint": "The green/red veg/non-veg symbol or declaration.",
    },
    {
        "key": "date_marking",
        "label": "Best before / expiry date",
        "patterns": [r"best\s*before", r"expiry", r"exp\s*date", r"use\s*by", r"\d{2}[/\-]\d{2}[/\-]\d{2,4}"],
        "hint": "Best-before or expiry date marking.",
    },
    {
        "key": "batch",
        "label": "Batch / lot number",
        "patterns": [r"batch", r"lot\s*(no|number)", r"\blot\b"],
        "hint": "Batch or lot code for traceability.",
    },
    {
        "key": "storage",
        "label": "Storage instructions",
        "patterns": [r"store\s+in", r"storage", r"keep\s+in", r"refrigerat", r"cool\s+dry"],
        "hint": "Storage conditions (where applicable).",
    },
    {
        "key": "customer_care",
        "label": "Customer care details",
        "patterns": [r"customer\s*care", r"consumer\s*care", r"helpline", r"\b1[-\s]?800\b", r"@[a-z0-9.\-]+\.(com|in)"],
        "hint": "Customer care contact for complaints.",
    },
]


class LabelComplianceService:
    """Checks whether a label text contains each mandatory declaration."""

    def check(self, text: Optional[str]) -> dict:
        text_lower = (text or "").lower()

        results: List[dict] = []
        present = missing = 0

        for check in CHECKS:
            matched = None
            for pattern in check["patterns"]:
                m = re.search(pattern, text_lower, re.IGNORECASE)
                if m:
                    matched = m.group(0).strip()
                    break

            if not text_lower.strip():
                status = "uncertain"
            elif matched:
                status = "present"
                present += 1
            else:
                status = "missing"
                missing += 1

            results.append({
                "key": check["key"],
                "label": check["label"],
                "status": status,
                "matched_text": matched,
                "hint": check["hint"],
            })

        total = len(CHECKS)
        score = round((present / total) * 100) if text_lower.strip() else 0

        return {
            "checks": results,
            "present_count": present,
            "missing_count": missing,
            "total": total,
            "completeness_percent": score,
            "missing_labels": [r["label"] for r in results if r["status"] == "missing"],
            "note": (
                "This is an automated completeness check of the extracted text, "
                "not a legal certification. OCR may miss text - always verify the "
                "physical label. Based on FSSAI labelling norms and general best practice."
            ),
        }
