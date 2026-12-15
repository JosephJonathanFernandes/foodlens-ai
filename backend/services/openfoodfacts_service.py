"""Open Food Facts service: free, open product database lookup by barcode.

Open Food Facts (https://openfoodfacts.org) is a free, open, collaborative
database of 3M+ food products. No API key required.

API docs: https://openfoodfacts.github.io/openfoodfacts-server/api/
"""

from typing import Optional, Dict, Any

import httpx


OFF_BASE_URL = "https://world.openfoodfacts.org"
OFF_USER_AGENT = "FoodLensAI/1.0 (contact: foodlens-ai)"


class OpenFoodFactsService:
    """Looks up product information by barcode from Open Food Facts."""

    def __init__(self, base_url: str = OFF_BASE_URL, timeout: float = 15.0):
        self.base_url = base_url
        self.timeout = timeout

    def lookup_barcode(self, barcode: str) -> Optional[dict]:
        """Fetch a product by barcode. Returns None if not found or on error."""
        barcode = str(barcode).strip()
        if not barcode.isdigit() or len(barcode) < 8:
            return None

        url = f"{self.base_url}/api/v2/product/{barcode}.json"
        fields = (
            "product_name,product_name_en,brands,generic_name,categories,"
            "ingredients_text,ingredients_text_en,allergens,allergens_tags,"
            "traces,traces_tags,nutriments,nova_group,nutriscore_grade,"
            "image_url,image_front_url,quantity,manufacturing_places,"
            "labels,labels_tags,additives_tags,additives_n,countries"
        )
        try:
            with httpx.Client(timeout=self.timeout) as client:
                resp = client.get(
                    url,
                    params={"fields": fields},
                    headers={"User-Agent": OFF_USER_AGENT},
                )
                if resp.status_code == 404:
                    return None
                resp.raise_for_status()
                data = resp.json()
        except (httpx.HTTPError, ValueError):
            return None

        if data.get("status") != 1 or "product" not in data:
            return None

        p = data["product"]
        return {
            "barcode": barcode,
            "source": "openfoodfacts",
            "product_name": p.get("product_name_en") or p.get("product_name"),
            "brand": p.get("brands"),
            "generic_name": p.get("generic_name"),
            "quantity": p.get("quantity"),
            "categories": p.get("categories"),
            "ingredients_text": p.get("ingredients_text_en") or p.get("ingredients_text"),
            "allergens": p.get("allergens_tags") or [],
            "traces": p.get("traces_tags") or [],
            "nutriments": p.get("nutriments") or {},
            "nova_group": p.get("nova_group"),
            "nutriscore_grade": p.get("nutriscore_grade"),
            "image_url": p.get("image_front_url") or p.get("image_url"),
            "labels": p.get("labels_tags") or [],
            "additives": p.get("additives_tags") or [],
            "additives_count": p.get("additives_n") or 0,
            "manufacturing_places": p.get("manufacturing_places"),
        }

    def search_products(self, query: str, limit: int = 10) -> list:
        """Search products by name. Returns a list of lightweight product summaries."""
        if not query or not query.strip():
            return []
        url = f"{self.base_url}/cgi/search.pl"
        params = {
            "search_terms": query.strip(),
            "search_simple": 1,
            "action": "process",
            "json": 1,
            "page_size": limit,
            "fields": "code,product_name,brands,image_front_url,nova_group,nutriscore_grade",
        }
        try:
            with httpx.Client(timeout=self.timeout) as client:
                resp = client.get(url, params=params, headers={"User-Agent": OFF_USER_AGENT})
                resp.raise_for_status()
                data = resp.json()
        except (httpx.HTTPError, ValueError):
            return []

        products = []
        for p in data.get("products", [])[:limit]:
            if not p.get("product_name"):
                continue
            products.append({
                "barcode": p.get("code"),
                "product_name": p.get("product_name"),
                "brand": p.get("brands"),
                "image_url": p.get("image_front_url"),
                "nova_group": p.get("nova_group"),
                "nutriscore_grade": p.get("nutriscore_grade"),
                "source": "openfoodfacts",
            })
        return products
