"""Text extraction service: normalizes OCR output and classifies sections."""

import re
from dataclasses import dataclass, field
from typing import List, Optional


@dataclass
class ExtractedField:
    name: str
    value: str
    confidence: Optional[float] = None
    source_image: Optional[str] = None
    box: Optional[tuple] = None


@dataclass
class SectionClassification:
    section: str  # e.g. "ingredients", "nutrition", "allergens", "other"
    text: str
    confidence: float = 0.0


class TextExtractionService:
    def __init__(self):
        # Simple keyword-based classifiers (extensible, deterministic, no hallucination)
        self.section_keywords = {
            "ingredients": ["ingredients", "ingredient", "contains", "made with"],
            "nutrition": ["nutrition", "energy", "calories", "fat", "protein", "carbohydrate", "sodium", "sugar", "fibre", "fiber"],
            "allergens": ["allergen", "contains", "may contain", "traces of", "produced in"],
            "manufacturing": ["manufactured", "manufacturer", "packed", "batch", "mfg", "mfg date"],
            "dates": ["expiry", "best before", "use by", "date of manufacture", "exp", "best before end"],
            "additives": ["ins", "e-number", "e number", "preservative", "additive", "colour", "color", "sweetener"],
            "claims": ["natural", "organic", "no added sugar", "sugar free", "low fat", "high protein", "multigrain", "fortified"],
            "storage": ["store", "storage", "keep", "refrigerate", "cool", "dry place"],
            "preparation": ["prepare", "preparation", "cooking", "instructions", "how to use"],
            "customer_care": ["customer care", "consumer care", "helpline", "contact", "email", "phone"],
            "fssai": ["fssai", "licence", "license", "registration"],
        }

    def normalize(self, raw_text: str) -> str:
        """Normalize OCR text: collapse whitespace, strip, preserve line structure."""
        lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
        return "\n".join(lines)

    # Prefixes that are not part of an ingredient name
    _INGREDIENT_PREFIXES = re.compile(
        r"^\s*(ingredients?|contains?|may\s+contain|includes?|made\s+with|composition)\s*[:\-]?\s*",
        re.IGNORECASE,
    )
    # Lines that describe the manufacturer, not ingredients
    _NON_INGREDIENT = re.compile(
        r"(manufactur|packed\s+by|marketed\s+by|best\s+before|expiry|net\s+(qty|quantity|wt)|"
        r"fssai|licen[cs]e|customer\s+care|helpline|store\s+in|nutrition)",
        re.IGNORECASE,
    )

    def split_ingredients(self, text: str, limit: int = 60) -> List[str]:
        """Split an ingredients block into clean ingredient tokens.

        Handles commas/semicolons/newlines, strips percentages and the
        'Ingredients:'/'Contains:' prefixes, splits on ' and ', drops
        non-ingredient lines, and de-duplicates while preserving order.
        """
        if not text:
            return []

        cleaned_lines = []
        for line in text.splitlines():
            if not line.strip():
                continue
            if self._NON_INGREDIENT.search(line) and not re.search(r"ingredient", line, re.IGNORECASE):
                continue
            cleaned_lines.append(self._INGREDIENT_PREFIXES.sub("", line.strip()))

        blob = " ".join(cleaned_lines)
        # Split on commas, semicolons, and newlines
        parts = re.split(r"[,;\n]", blob)
        tokens: List[str] = []
        for part in parts:
            # Split "salt and sugar" into two
            for sub in re.split(r"\s+and\s+", part, flags=re.IGNORECASE):
                token = sub.strip(" .:-()[]")
                # Strip an inline 'Contains:' / 'Ingredients:' label
                token = self._INGREDIENT_PREFIXES.sub("", token).strip(" .:-")
                # Drop percentages / pure numbers / units-only tokens
                token = re.sub(r"\(\s*\d+(\.\d+)?\s*%\s*\)", "", token)
                token = re.sub(r"\b\d+(\.\d+)?\s*%", "", token)
                token = token.strip(" .:-()[]")
                if not token or re.fullmatch(r"[\d\s.%]+", token):
                    continue
                if len(token) < 2:
                    continue
                tokens.append(token)

        # De-duplicate, case-insensitive, preserving order
        seen = set()
        result = []
        for t in tokens:
            key = t.lower()
            if key in seen:
                continue
            seen.add(key)
            result.append(t)
            if len(result) >= limit:
                break
        return result

    def classify_sections(self, text: str) -> List[SectionClassification]:
        """Classify lines into sections. Unclassified lines go to 'other'."""
        classified: List[SectionClassification] = []
        other_lines: List[str] = []
        for line in text.splitlines():
            lowered = line.lower()
            matched = False
            for section, keywords in self.section_keywords.items():
                for kw in keywords:
                    if kw in lowered:
                        classified.append(SectionClassification(section=section, text=line, confidence=0.6))
                        matched = True
                        break
                if matched:
                    break
            if not matched:
                other_lines.append(line)
        if other_lines:
            classified.append(SectionClassification(section="other", text="\n".join(other_lines), confidence=0.3))
        return classified

    def extract_fields(self, text: str, source_image: Optional[str] = None) -> List[ExtractedField]:
        """Heuristic field extraction. Returns raw fields without inventing values."""
        fields: List[ExtractedField] = []
        lowered = text.lower()

        # Product name heuristic: first meaningful line
        lines = [l.strip() for l in text.splitlines() if l.strip()]
        if lines:
            fields.append(ExtractedField(name="product_name", value=lines[0], source_image=source_image))

        # Brand heuristic: look for "brand:" or use product name
        brand_match = re.search(r"brand\s*[:\-]\s*([^\n]+)", text, re.IGNORECASE)
        if brand_match:
            fields.append(ExtractedField(name="brand", value=brand_match.group(1).strip(), source_image=source_image))

        # Serving size
        serving_match = re.search(r"serving\s*size\s*[:\-]\s*([^\n]+)", text, re.IGNORECASE)
        if serving_match:
            fields.append(ExtractedField(name="serving_size", value=serving_match.group(1).strip(), source_image=source_image))

        # Net quantity
        qty_match = re.search(r"(net\s*qty|net\s*weight|quantity)\s*[:\-]\s*([^\n]+)", text, re.IGNORECASE)
        if qty_match:
            fields.append(ExtractedField(name="net_quantity", value=qty_match.group(2).strip(), source_image=source_image))

        # Dates
        for label, pattern in [("manufacturing_date", r"mfg\s*date[:\-]\s*([^\n]+)"),
                               ("expiry_date", r"expiry[:\-]\s*([^\n]+)"),
                               ("best_before", r"best\s*before[:\-]\s*([^\n]+)"),
                               ("batch_number", r"batch\s*(?:no|number)[:\-]\s*([^\n]+)")]:
            m = re.search(pattern, text, re.IGNORECASE)
            if m:
                fields.append(ExtractedField(name=label, value=m.group(1).strip(), source_image=source_image))

        # FSSAI
        fssai_match = re.search(r"fssai[^\n]{0,40}", text, re.IGNORECASE)
        if fssai_match:
            fields.append(ExtractedField(name="fssai_licence", value=fssai_match.group(0).strip(), source_image=source_image))

        return fields
