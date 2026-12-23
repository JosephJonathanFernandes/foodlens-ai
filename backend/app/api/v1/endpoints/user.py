"""User endpoints: profile, dietary preferences, scans."""

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import uuid

from datetime import date, datetime

from database.session import SessionLocal
from models import scan as models
from models import user as user_models
from models import diary as diary_models
from models import pantry as pantry_models
from models import mealplan as mealplan_models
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


@router.get("/users/{user_id}/export", response_model=schemas.BackupExport, tags=["user"])
def export_user_data(user_id: str, db: Session = Depends(get_db)):
    """Export all of a user's data as a JSON backup."""
    user = db.query(user_models.User).filter(user_models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    def rows(model, *filters):
        q = db.query(model)
        for f in filters:
            q = q.filter(f)
        return q.all()

    dietary = (
        db.query(user_models.DietaryProfile)
        .filter(user_models.DietaryProfile.user_id == user_id)
        .first()
    )

    data = {
        "user": {"id": user.id, "email": user.email, "name": user.name, "language": user.language},
        "dietary": (
            {
                "avoid_milk": dietary.avoid_milk,
                "avoid_peanuts": dietary.avoid_peanuts,
                "avoid_tree_nuts": dietary.avoid_tree_nuts,
                "avoid_soy": dietary.avoid_soy,
                "avoid_wheat": dietary.avoid_wheat,
                "avoid_eggs": dietary.avoid_eggs,
                "avoid_fish": dietary.avoid_fish,
                "avoid_crustaceans": dietary.avoid_crustaceans,
                "avoid_sesame": dietary.avoid_sesame,
                "avoid_mustard": dietary.avoid_mustard,
                "avoid_gluten": dietary.avoid_gluten,
                "is_vegetarian": dietary.is_vegetarian,
                "is_vegan": dietary.is_vegan,
                "is_halal": dietary.is_halal,
                "is_kosher": dietary.is_kosher,
                "is_low_sugar": dietary.is_low_sugar,
                "is_low_sodium": dietary.is_low_sodium,
                "is_low_fat": dietary.is_low_fat,
                "is_high_protein": dietary.is_high_protein,
                "is_diabetes_friendly": dietary.is_diabetes_friendly,
            }
            if dietary
            else None
        ),
        "scans": [
            {"id": s.id, "product_name": s.product_name, "brand": s.brand, "status": s.status,
             "created_at": s.created_at.isoformat() if s.created_at else None}
            for s in rows(models.Scan, models.Scan.user_id == user_id)
        ],
        "diary": [
            {"product_name": e.product_name, "meal_type": e.meal_type, "entry_date": str(e.entry_date),
             "calories": e.calories, "sugar_g": e.sugar_g, "sodium_mg": e.sodium_mg, "protein_g": e.protein_g}
            for e in rows(diary_models.DiaryEntry, diary_models.DiaryEntry.user_id == user_id)
        ],
        "pantry": [
            {"name": i.name, "quantity": i.quantity, "unit": i.unit, "category": i.category}
            for i in rows(pantry_models.PantryItem, pantry_models.PantryItem.user_id == user_id)
        ],
        "shopping": [
            {"product_name": i.product_name, "quantity": i.quantity, "unit": i.unit, "purchased": i.purchased}
            for i in rows(user_models.ShoppingItem, user_models.ShoppingItem.user_id == user_id)
        ],
        "expiry": [
            {"product_name": i.product_name, "expiry_date": str(i.expiry_date)}
            for i in rows(user_models.ExpiryItem, user_models.ExpiryItem.user_id == user_id)
        ],
        "favorites": [
            {"product_name": f.product_name, "brand": f.brand, "barcode": f.barcode}
            for f in rows(user_models.FavoriteProduct, user_models.FavoriteProduct.user_id == user_id)
        ],
        "meal_plan": [
            {"plan_date": str(m.plan_date), "meal_type": m.meal_type, "recipe_name": m.recipe_name}
            for m in rows(mealplan_models.MealPlanEntry, mealplan_models.MealPlanEntry.user_id == user_id)
        ],
    }
    return schemas.BackupExport(
        user_id=user_id,
        exported_at=datetime.utcnow().isoformat(),
        data=data,
    )


@router.post("/users/{user_id}/import", tags=["user"])
def import_user_data(user_id: str, payload: dict, db: Session = Depends(get_db)):
    """Import a JSON backup produced by /export (merges into the user's data)."""
    user = db.query(user_models.User).filter(user_models.User.id == user_id).first()
    if not user:
        user = user_models.User(id=user_id)
        db.add(user)
        db.commit()

    data = payload.get("data", payload)
    counts = {}

    # Dietary profile
    if isinstance(data.get("dietary"), dict):
        UserService(db).update_dietary_profile(user_id, **data["dietary"])
        counts["dietary"] = 1

    # Pantry
    n = 0
    for it in data.get("pantry") or []:
        db.add(pantry_models.PantryItem(
            id=str(uuid.uuid4()), user_id=user_id, name=it.get("name", "?"),
            quantity=it.get("quantity", 1), unit=it.get("unit"), category=it.get("category"),
        ))
        n += 1
    counts["pantry"] = n

    # Shopping
    n = 0
    for it in data.get("shopping") or []:
        db.add(user_models.ShoppingItem(
            id=str(uuid.uuid4()), user_id=user_id, product_name=it.get("product_name", "?"),
            quantity=it.get("quantity", 1), unit=it.get("unit"),
            purchased=it.get("purchased", False),
        ))
        n += 1
    counts["shopping"] = n

    # Expiry
    n = 0
    for it in data.get("expiry") or []:
        try:
            exp = date.fromisoformat(it.get("expiry_date"))
        except (TypeError, ValueError):
            continue
        item = user_models.ExpiryItem(
            id=str(uuid.uuid4()), user_id=user_id,
            product_name=it.get("product_name", "?"), expiry_date=exp,
        )
        item.update_days_remaining()
        db.add(item)
        n += 1
    counts["expiry"] = n

    # Favorites
    n = 0
    for it in data.get("favorites") or []:
        db.add(user_models.FavoriteProduct(
            id=str(uuid.uuid4()), user_id=user_id,
            product_name=it.get("product_name"), brand=it.get("brand"), barcode=it.get("barcode"),
        ))
        n += 1
    counts["favorites"] = n

    # Diary
    n = 0
    for it in data.get("diary") or []:
        try:
            d = date.fromisoformat(it.get("entry_date"))
        except (TypeError, ValueError):
            d = date.today()
        db.add(diary_models.DiaryEntry(
            id=str(uuid.uuid4()), user_id=user_id, product_name=it.get("product_name", "?"),
            meal_type=it.get("meal_type", "snack"), entry_date=d,
            calories=it.get("calories"), sugar_g=it.get("sugar_g"),
            sodium_mg=it.get("sodium_mg"), protein_g=it.get("protein_g"),
        ))
        n += 1
    counts["diary"] = n

    # Meal plan
    n = 0
    for it in data.get("meal_plan") or []:
        try:
            d = date.fromisoformat(it.get("plan_date"))
        except (TypeError, ValueError):
            continue
        db.add(mealplan_models.MealPlanEntry(
            id=str(uuid.uuid4()), user_id=user_id, plan_date=d,
            meal_type=it.get("meal_type", "dinner"), recipe_name=it.get("recipe_name", "?"),
        ))
        n += 1
    counts["meal_plan"] = n

    db.commit()
    return {"detail": "Imported", "counts": counts}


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

