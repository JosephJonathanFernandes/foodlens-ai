"""Product endpoints: barcode lookup, product database, substitutions."""

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from database.session import SessionLocal
from models import scan as models
from schemas import user as schemas
from services.product_service import ProductService
from services.openfoodfacts_service import OpenFoodFactsService
from services.nutrigraph_service import NutriGraphService, normalize_barcode
from services.nova_service import NovaService, NOVA_INFO

router = APIRouter()

off_service = OpenFoodFactsService()
nova_service = NovaService()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _nova_from_group(group) -> Optional[dict]:
    """Build a NOVA block from an explicit group number, or None."""
    try:
        g = int(group)
    except (ValueError, TypeError):
        return None
    if g not in NOVA_INFO:
        return None
    info = NOVA_INFO[g]
    return {
        "nova_group": g,
        "label": info["label"],
        "short": info["short"],
        "description": info["description"],
        "markers": [],
        "confidence": 90,
        "color": info["color"],
    }


@router.get("/lookup/{barcode}", tags=["product"])
def lookup_barcode(barcode: str, db: Session = Depends(get_db)):
    """Look up a product by barcode through a provider chain.

    Order: local database -> NutriGraphAPI (if enabled) -> Open Food Facts.
    Every provider failure falls through to the next. The response always
    names its `source` and includes `attribution` when required.
    """
    code = normalize_barcode(barcode)

    # 1. Local database
    svc = ProductService(db)
    local = svc.get_product_by_barcode(code)
    if local:
        nova = nova_service.classify(ingredients_text=local.ingredients_text, additives_count=0)
        return {
            "found": True,
            "source": "local",
            "product": {
                "id": local.id,
                "barcode": local.barcode,
                "product_name": local.product_name,
                "brand": local.brand,
                "ingredients_text": local.ingredients_text,
                "nutrition_text": local.nutrition_text,
                "allergens_text": local.allergens_text,
                "image_url": local.image_url,
            },
            "nova": nova,
        }

    # 2. NutriGraphAPI (optional provider; falls back on 404/429/timeout)
    ng = NutriGraphService()
    if ng.is_enabled():
        ng_product = ng.fetch_product(code)
        if ng_product:
            nova = _nova_from_group(ng_product.get("nova_group")) or nova_service.classify(
                ingredients_text=ng_product.get("ingredients_text"),
                additives_count=0,
            )
            return {
                "found": True,
                "source": "nutrigraph",
                "attribution": "Data by NutriGraphAPI",
                "product": ng_product,
                "nova": nova,
            }

    # 3. Open Food Facts
    off_product = off_service.lookup_barcode(code)
    if off_product:
        nova = nova_service.classify(
            ingredients_text=off_product.get("ingredients_text"),
            additives_count=off_product.get("additives_count", 0),
        )
        off_nova = _nova_from_group(off_product.get("nova_group"))
        if off_nova:
            off_nova["markers"] = nova.get("markers", [])
            off_nova["source"] = "openfoodfacts"
            nova = off_nova
        return {
            "found": True,
            "source": "openfoodfacts",
            "product": off_product,
            "nova": nova,
        }

    return {"found": False, "barcode": code, "message": "Product not found in any database."}


@router.get("/search-off", tags=["product"])
def search_open_food_facts(q: str, limit: int = Query(10, le=25)):
    """Search the Open Food Facts database by product name."""
    results = off_service.search_products(q, limit=limit)
    return {"query": q, "count": len(results), "results": results}


@router.get("/search-nutrigraph", tags=["product"])
def search_nutrigraph(q: str, limit: int = Query(10, le=25)):
    """Search products via NutriGraphAPI (if enabled). Returns [] otherwise."""
    ng = NutriGraphService()
    if not ng.is_enabled():
        return {"query": q, "count": 0, "results": [], "enabled": False}
    results = ng.search(q, limit=limit)
    return {"query": q, "count": len(results), "results": results, "enabled": True}


@router.post("/products", response_model=schemas.ProductOut, tags=["product"])
def create_product(request: schemas.ProductCreate, db: Session = Depends(get_db)):
    svc = ProductService(db)
    product = svc.get_or_create_product(
        barcode=request.barcode,
        product_name=request.product_name,
        brand=request.brand,
        manufacturer=request.manufacturer,
        category=request.category,
        ingredients_text=request.ingredients_text,
        nutrition_text=request.nutrition_text,
        allergens_text=request.allergens_text,
        claims_text=request.claims_text,
        image_url=request.image_url,
    )
    return product


# NOTE: static paths must come before /products/{product_id} to avoid being captured as an id.
@router.get("/products/search", response_model=List[schemas.ProductOut], tags=["product"])
def search_products(q: str, limit: int = Query(10, le=50), db: Session = Depends(get_db)):
    svc = ProductService(db)
    return svc.search_products(query=q, limit=limit)


@router.get("/products/barcode/{barcode}", response_model=schemas.ProductOut, tags=["product"])
def get_product_by_barcode(barcode: str, db: Session = Depends(get_db)):
    svc = ProductService(db)
    product = svc.get_product_by_barcode(barcode)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


@router.get("/products/{product_id}", response_model=schemas.ProductOut, tags=["product"])
def get_product(product_id: str, db: Session = Depends(get_db)):
    svc = ProductService(db)
    product = svc.get_product(product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


@router.post("/products/{product_id}/substitutions", response_model=schemas.ProductSubstitutionOut, tags=["product"])
def add_substitution(
    product_id: str,
    substitute_product_id: str,
    reason: Optional[str] = None,
    confidence: Optional[int] = None,
    db: Session = Depends(get_db),
):
    svc = ProductService(db)
    sub = svc.add_substitution(
        product_id=product_id,
        substitute_product_id=substitute_product_id,
        reason=reason,
        confidence=confidence,
    )
    return sub


@router.get("/products/{product_id}/substitutions", response_model=List[schemas.ProductSubstitutionOut], tags=["product"])
def get_substitutions(product_id: str, db: Session = Depends(get_db)):
    svc = ProductService(db)
    return svc.get_substitutions(product_id)


@router.get("/products/{product_id}/suggest-substitutions", response_model=List[dict], tags=["product"])
def suggest_substitutions(
    product_id: str,
    user_id: Optional[str] = None,
    db: Session = Depends(get_db),
):
    svc = ProductService(db)
    dietary_profile = None
    if user_id:
        from services.user_service import UserService
        us = UserService(db)
        dietary_profile = us.get_dietary_profile(user_id)
    return svc.auto_suggest_substitutions(product_id, dietary_profile)
