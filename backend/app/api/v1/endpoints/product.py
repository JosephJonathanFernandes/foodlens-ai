"""Product endpoints: barcode lookup, product database, substitutions."""

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from database.session import SessionLocal
from models import scan as models
from schemas import scan as schemas
from services.product_service import ProductService

router = APIRouter()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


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


@router.get("/products/{product_id}", response_model=schemas.ProductOut, tags=["product"])
def get_product(product_id: str, db: Session = Depends(get_db)):
    svc = ProductService(db)
    product = svc.get_product(product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


@router.get("/products/barcode/{barcode}", response_model=schemas.ProductOut, tags=["product"])
def get_product_by_barcode(barcode: str, db: Session = Depends(get_db)):
    svc = ProductService(db)
    product = svc.get_product_by_barcode(barcode)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


@router.get("/products/search", response_model=List[schemas.ProductOut], tags=["product"])
def search_products(q: str, limit: int = Query(10, le=50), db: Session = Depends(get_db)):
    svc = ProductService(db)
    return svc.search_products(query=q, limit=limit)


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
