"""User endpoints: profile, dietary preferences, scans."""

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import uuid

from database.session import SessionLocal
from models import scan as models
from models import user as user_models
from schemas import scan as scan_schemas
from schemas import user as schemas
from services.user_service import UserService

router = APIRouter()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.post("/users", response_model=schemas.UserOut, tags=["user"])
def create_user(request: schemas.UserCreate, db: Session = Depends(get_db)):
    svc = UserService(db)
    user = svc.get_or_create_user(
        user_id=request.id,
        email=request.email,
        name=request.name,
        language=request.language,
    )
    return user


@router.get("/users/{user_id}", response_model=schemas.UserOut, tags=["user"])
def get_user(user_id: str, db: Session = Depends(get_db)):
    svc = UserService(db)
    user = svc.get_user(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.put("/users/{user_id}", response_model=schemas.UserOut, tags=["user"])
def update_user(user_id: str, request: schemas.UserCreate, db: Session = Depends(get_db)):
    svc = UserService(db)
    user = svc.update_user(
        user_id=user_id,
        email=request.email,
        name=request.name,
        language=request.language,
    )
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.delete("/users/{user_id}", tags=["user"])
def delete_user(user_id: str, db: Session = Depends(get_db)):
    svc = UserService(db)
    if not svc.delete_user(user_id):
        raise HTTPException(status_code=404, detail="User not found")
    return {"detail": "User deleted"}


@router.get("/users/{user_id}/scans", response_model=List[scan_schemas.ScanHistoryItem], tags=["user"])
def get_user_scans(user_id: str, db: Session = Depends(get_db)):
    svc = UserService(db)
    scans = svc.get_user_scans(user_id)
    return [
        scan_schemas.ScanHistoryItem(
            id=s.id,
            product_name=s.product_name,
            brand=s.brand,
            status=s.status,
            created_at=s.created_at,
        )
        for s in scans
    ]


# ---- Dietary Profile ----

@router.get("/users/{user_id}/dietary", response_model=schemas.DietaryProfileOut, tags=["user"])
def get_dietary_profile(user_id: str, db: Session = Depends(get_db)):
    svc = UserService(db)
    profile = svc.get_or_create_dietary_profile(user_id)
    return profile


@router.put("/users/{user_id}/dietary", response_model=schemas.DietaryProfileOut, tags=["user"])
def update_dietary_profile(user_id: str, request: schemas.DietaryProfileUpdate, db: Session = Depends(get_db)):
    svc = UserService(db)
    profile = svc.update_dietary_profile(
        user_id=user_id,
        avoid_milk=request.avoid_milk,
        avoid_peanuts=request.avoid_peanuts,
        avoid_tree_nuts=request.avoid_tree_nuts,
        avoid_soy=request.avoid_soy,
        avoid_wheat=request.avoid_wheat,
        avoid_eggs=request.avoid_eggs,
        avoid_fish=request.avoid_fish,
        avoid_crustaceans=request.avoid_crustaceans,
        avoid_sesame=request.avoid_sesame,
        avoid_mustard=request.avoid_mustard,
        avoid_gluten=request.avoid_gluten,
        is_vegetarian=request.is_vegetarian,
        is_vegan=request.is_vegan,
        is_halal=request.is_halal,
        is_kosher=request.is_kosher,
        is_low_sugar=request.is_low_sugar,
        is_low_sodium=request.is_low_sodium,
        is_low_fat=request.is_low_fat,
        is_high_protein=request.is_high_protein,
        is_diabetes_friendly=request.is_diabetes_friendly,
        custom_allergens=request.custom_allergens,
        custom_avoid_ingredients=request.custom_avoid_ingredients,
    )
    if not profile:
        raise HTTPException(status_code=404, detail="User not found")
    return profile


# ---- Favorites ----

@router.post("/users/{user_id}/favorites", response_model=schemas.FavoriteProductOut, tags=["user"])
def add_favorite(user_id: str, request: schemas.FavoriteProductCreate, db: Session = Depends(get_db)):
    fav = user_models.FavoriteProduct(
        id=str(uuid.uuid4()),
        user_id=user_id,
        product_id=request.product_id,
        product_name=request.product_name,
        brand=request.brand,
        barcode=request.barcode,
    )
    db.add(fav)
    db.commit()
    db.refresh(fav)
    return fav


@router.get("/users/{user_id}/favorites", response_model=List[schemas.FavoriteProductOut], tags=["user"])
def get_favorites(user_id: str, db: Session = Depends(get_db)):
    return (
        db.query(user_models.FavoriteProduct)
        .filter(user_models.FavoriteProduct.user_id == user_id)
        .order_by(user_models.FavoriteProduct.created_at.desc())
        .all()
    )


@router.delete("/users/{user_id}/favorites/{fav_id}", tags=["user"])
def delete_favorite(user_id: str, fav_id: str, db: Session = Depends(get_db)):
    fav = (
        db.query(user_models.FavoriteProduct)
        .filter(
            user_models.FavoriteProduct.id == fav_id,
            user_models.FavoriteProduct.user_id == user_id,
        )
        .first()
    )
    if not fav:
        raise HTTPException(status_code=404, detail="Favorite not found")
    db.delete(fav)
    db.commit()
    return {"detail": "Favorite removed"}

