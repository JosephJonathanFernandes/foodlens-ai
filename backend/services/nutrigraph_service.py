"""NutriGraphAPI provider (optional).

Wraps the two REST endpoints:
  GET /v1/fetch?barcode={code}
  GET /v1/search?q={query}

Design goals:
  * Keep the vendor behind this adapter (no coupling elsewhere).
  * Never expose the API key to clients - the key is read from the server env.
  * Server-side TTL cache (max 24h) to protect the free quota.
  * Graceful failure (404 / 429 / timeout / network) -> return None so the
    caller can fall back to another provider.
  * Preserve the dual-layer fields: manufacturer-stated (scraped_data / *Stated)
    vs AI-inferred (analysed_data / *Qualified).

No live calls are made in tests: `_http_get` is monkeypatched.
"""

import time
from typing import Any, Dict, List, Optional, Tuple

import httpx


# ---- TTL cache (module level so it survives across requests) ----

_CACHE: Dict[str, Tuple[float, Any]] = {}
_CACHE_MAX_ENTRIES = 1000


def _cache_get(key: str, ttl_seconds: int) -> Optional[Any]:
    entry = _CACHE.get(key)
    if not entry:
        return None
    ts, value = entry
    if time.time() - ts > ttl_seconds:
        _CACHE.pop(key, None)
        return None
    return value


def _cache_set(key: str, value: Any) -> None:
    if len(_CACHE) >= _CACHE_MAX_ENTRIES:
        # Drop the oldest entry
        oldest = min(_CACHE.items(), key=lambda kv: kv[1][0])[0]
        _CACHE.pop(oldest, None)
    _CACHE[key] = (time.time(), value)


def clear_cache() -> None:
    """Clear the provider cache (used by tests)."""
    _CACHE.clear()


def normalize_barcode(barcode: Optional[str]) -> str:
    """Strip spaces and hyphens from a barcode."""
    if not barcode:
        return ""
    return barcode.replace(" ", "").replace("-", "").strip()


class NutriGraphService:
    """Adapter for NutriGraphAPI."""

    def __init__(self, api_key: Optional[str] = None, base_url: Optional[str] = None):
        from app.core.config import settings
        self.enabled = settings.NUTRIGRAPH_ENABLED
        self.api_key = api_key if api_key is not None else settings.NUTRIGRAPH_API_KEY
        self.base_url = (base_url or settings.NUTRIGRAPH_BASE_URL).rstrip("/")
        self.ttl_seconds = max(0, min(settings.NUTRIGRAPH_CACHE_TTL_HOURS, 24)) * 3600
        self.timeout = 12.0

    def is_enabled(self) -> bool:
        return bool(self.enabled and self.api_key)

    # ------------------------------------------------------------------
    # HTTP (monkeypatched in tests)
    # ------------------------------------------------------------------

    def _http_get(self, path: str, params: dict) -> Tuple[int, Any]:
        """Return (status_code, json_body). Raises on network errors."""
        with httpx.Client(timeout=self.timeout) as client:
            resp = client.get(
                f"{self.base_url}{path}",
                params=params,
                headers={"X-API-Key": self.api_key, "Accept": "application/json"},
            )
            try:
                body = resp.json()
            except ValueError:
                body = None
            return resp.status_code, body

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def fetch_product(self, barcode: str) -> Optional[dict]:
        """Fetch and normalize a product by barcode. Returns None on any failure."""
        if not self.is_enabled():
            return None
        code = normalize_barcode(barcode)
        if not code:
            return None

        cache_key = f"fetch:{code}"
        cached = _cache_get(cache_key, self.ttl_seconds)
        if cached is not None:
            return cached

        try:
            status, body = self._http_get("/v1/fetch", {"barcode": code})
        except (httpx.HTTPError, Exception):
            return None  # timeout / network -> fall back

        if status != 200 or not isinstance(body, dict):
            return None  # 404 / 429 / 5xx -> fall back

        normalized = self.normalize_product(code, body)
        _cache_set(cache_key, normalized)
        return normalized

    def search(self, query: str, limit: int = 10) -> List[dict]:
        """Search products by name. Returns [] on any failure."""
        if not self.is_enabled() or not query.strip():
            return []
        q = query.strip()

        cache_key = f"search:{q}:{limit}"
        cached = _cache_get(cache_key, self.ttl_seconds)
        if cached is not None:
            return cached

        try:
            status, body = self._http_get("/v1/search", {"q": q})
        except Exception:
            return []

        if status != 200:
            return []

        items = []
        raw_items = []
        if isinstance(body, dict):
            raw_items = body.get("results") or body.get("products") or body.get("data") or []
        elif isinstance(body, list):
            raw_items = body

        for item in raw_items[:limit]:
            if not isinstance(item, dict):
                continue
            product = self.normalize_product(
                normalize_barcode(str(item.get("barcode") or item.get("code") or "")), item
            )
            items.append({
                "barcode": product["barcode"],
                "product_name": product["product_name"],
                "brand": product["brand"],
                "nova_group": product.get("nova_group"),
                "nutriscore_grade": product.get("nutriscore_grade"),
                "source": "nutrigraph",
                "attribution": "Data by NutriGraphAPI",
            })

        _cache_set(cache_key, items)
        return items

    # ------------------------------------------------------------------
    # Normalization / mapping
    # ------------------------------------------------------------------

    def normalize_product(self, barcode: str, payload: dict) -> dict:
        """Map NutriGraph scraped_data / analysed_data into our product shape.

        Defensive: every field is optional. Manufacturer-stated values and
        AI-inferred values are kept in separate layers.
        """
        scraped = payload.get("scraped_data") or payload.get("scrapedData") or {}
        analysed = payload.get("analysed_data") or payload.get("analysedData") or {}
        if not isinstance(scraped, dict):
            scraped = {}
        if not isinstance(analysed, dict):
            analysed = {}

        # Real documented schema (v1.0)
        general = analysed.get("generalData") if isinstance(analysed.get("generalData"), dict) else {}
        additional = analysed.get("additionalInfo") if isinstance(analysed.get("additionalInfo"), dict) else {}
        allergen_obj = analysed.get("npiFoodPackagesAllergensIntolerances")
        allergen_obj = allergen_obj if isinstance(allergen_obj, dict) else {}
        nutrition_info = analysed.get("nutritionalInformation")
        nutrition_info = nutrition_info if isinstance(nutrition_info, dict) else {}

        # ---- Nutrition: real macronutrient arrays (stated wins over qualified) ----
        nutriments = {}
        for layer in ("qualified", "stated"):
            layer_obj = nutrition_info.get(layer)
            if not isinstance(layer_obj, dict):
                continue
            for item in layer_obj.get("macronutrients") or []:
                if not isinstance(item, dict):
                    continue
                name = item.get("name") or item.get("nutrient") or item.get("label")
                value = item.get("value")
                if value is None:
                    value = item.get("amount")
                if name is not None and value is not None:
                    nutriments[str(name).lower()] = value
        # Backward-compatible fallback to the older scraped nutriments shape
        old_nutriments = scraped.get("nutriments") or scraped.get("nutrition") or {}
        if isinstance(old_nutriments, dict):
            for k, v in old_nutriments.items():
                nutriments.setdefault(k, v)

        # ---- Allergens: on-pack (stated) vs inferred (qualified) ----
        allergens_stated = self._as_list(
            scraped.get("allergens") or scraped.get("allergens_tags")
        )
        allergens_inferred = []
        for a in (analysed.get("allergens_qualified") or analysed.get("allergensQualified") or []):
            if isinstance(a, dict):
                name = a.get("allergen") or a.get("name")
                if name:
                    allergens_inferred.append({
                        "allergen": str(name).replace("en:", ""),
                        "source": a.get("source", "ai_inferred"),
                        "confidence": a.get("confidence"),
                    })
            elif isinstance(a, str):
                allergens_inferred.append({"allergen": a.replace("en:", ""), "source": "ai_inferred", "confidence": None})
        # Real schema: *Qualified fields (per docs, use Qualified for safety logic)
        for key, val in allergen_obj.items():
            if not key.endswith("Qualified") or isinstance(val, (dict, list)):
                continue
            text = str(val or "").strip().lower()
            if not text or "free" in text or text.startswith("no"):
                continue
            present = val is True or "yes" in text or "contain" in text or "present" in text
            if not present:
                continue
            allergen = key[: -len("Qualified")].lower()
            if "may contain" in text or "trace" in text or "cross" in text:
                allergens_inferred.append({"allergen": allergen, "source": "ai_inferred", "confidence": None})
            else:
                allergens_stated.append(allergen)
        # De-duplicate while preserving order
        allergens_stated = list(dict.fromkeys(allergens_stated))

        product_name = (
            analysed.get("product_name")
            or general.get("productName")
            or scraped.get("product_name")
            or scraped.get("productName")
            or scraped.get("name")
            or general.get("category")
        )
        brand = general.get("brandName") or scraped.get("brands") or scraped.get("brand")
        ingredients_text = analysed.get("ingredients")
        if isinstance(ingredients_text, list):
            ingredients_text = ", ".join(
                str(i.get("name")) for i in ingredients_text
                if isinstance(i, dict) and i.get("name")
            )
        if not ingredients_text:
            ingredients_text = (
                scraped.get("ingredients_text")
                or scraped.get("ingredientsText")
            )
        quantity = scraped.get("quantity")

        nova = additional.get("nova_group") or analysed.get("nova_group") or analysed.get("novaGroup")
        nutriscore = (
            additional.get("nutriscore_grade")
            or analysed.get("nutriscore_grade")
            or analysed.get("nutriscoreGrade")
        )
        ecoscore = (
            additional.get("ecoscore")
            or analysed.get("ecoscore_grade")
            or analysed.get("ecoscoreGrade")
        )
        dietary = (
            additional.get("dietary_preference")
            or analysed.get("dietary_preference")
            or analysed.get("dietaryPreference")
        )

        return {
            "barcode": str(payload.get("gtin_barcode") or general.get("upc12") or barcode),
            "source": "nutrigraph",
            "attribution": "Data by NutriGraphAPI",
            "product_name": product_name,
            "brand": brand,
            "quantity": quantity,
            "ingredients_text": ingredients_text,
            # Dual-layer allergens preserved separately
            "allergens": allergens_stated,          # manufacturer-stated / Qualified-confirmed
            "allergens_inferred": allergens_inferred,  # AI-inferred / cross-contamination
            "may_contain": [a["allergen"] for a in allergens_inferred],
            "nutriments": nutriments,
            "nova_group": self._to_int(nova),
            "nutriscore_grade": nutriscore,
            "ecoscore_grade": ecoscore,
            "dietary_preference": dietary,
            "safety_labels": analysed.get("food_safety_labels") or {},
        }

    @staticmethod
    def _as_list(value: Any) -> List[str]:
        if not value:
            return []
        if isinstance(value, str):
            return [v.strip().replace("en:", "") for v in value.split(",") if v.strip()]
        if isinstance(value, list):
            return [str(v).replace("en:", "") for v in value]
        return []

    @staticmethod
    def _to_int(value: Any) -> Optional[int]:
        try:
            return int(value)
        except (ValueError, TypeError):
            return None
