"""Pantry endpoints: inventory CRUD and recipe suggestions."""

from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database.session import SessionLocal
from schemas import user as schemas
from services.pantry_service import PantryService

router = APIRouter()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.post("/items", response_model=schemas.PantryItemOut, tags=["pantry"])
def add_item(request: schemas.PantryItemCreate, db: Session = Depends(get_db)):
    svc = PantryService(db)
    data = request.model_dump()
    user_id = data.pop("user_id")
    name = data.pop("name")
    return svc.add_item(user_id, name, **data)


@router.get("/items", response_model=List[schemas.PantryItemOut], tags=["pantry"])
def get_items(user_id: str, db: Session = Depends(get_db)):
    svc = PantryService(db)
    return svc.get_items(user_id)


@router.put("/items/{item_id}", response_model=schemas.PantryItemOut, tags=["pantry"])
def update_item(item_id: str, request: schemas.PantryItemUpdate, db: Session = Depends(get_db)):
    svc = PantryService(db)
    item = svc.update_item(item_id, **request.model_dump())
    if not item:
        raise HTTPException(status_code=404, detail="Pantry item not found")
    return item


@router.delete("/items/{item_id}", tags=["pantry"])
def delete_item(item_id: str, db: Session = Depends(get_db)):
    svc = PantryService(db)
    if not svc.delete_item(item_id):
        raise HTTPException(status_code=404, detail="Pantry item not found")
    return {"detail": "Pantry item deleted"}


@router.post("/from-scan", response_model=List[schemas.PantryItemOut], tags=["pantry"])
def add_from_scan(user_id: str, scan_id: str, db: Session = Depends(get_db)):
    """Add a scan's ingredients to the pantry (deduplicated)."""
    svc = PantryService(db)
    return svc.add_from_scan(user_id, scan_id)


@router.get("/recipes", response_model=List[schemas.RecipeOut], tags=["pantry"])
def suggest_recipes(user_id: str, limit: int = 10, db: Session = Depends(get_db)):
    """Suggest recipes that can be made with the user's pantry items."""
    svc = PantryService(db)
    return svc.suggest_recipes(user_id, limit)


@router.get("/expiring", response_model=List[schemas.PantryItemOut], tags=["pantry"])
def get_expiring(user_id: str, days: int = 3, db: Session = Depends(get_db)):
    svc = PantryService(db)
    return svc.get_expiring(user_id, days)
