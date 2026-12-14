"""Shopping list endpoints."""

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database.session import SessionLocal
from schemas import scan as schemas
from services.shopping_service import ShoppingService

router = APIRouter()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.post("/shopping", response_model=schemas.ShoppingItemOut, tags=["shopping"])
def add_item(request: schemas.ShoppingItemCreate, db: Session = Depends(get_db)):
    svc = ShoppingService(db)
    item = svc.add_item(
        user_id=request.user_id,
        product_name=request.product_name,
        brand=request.brand,
        quantity=request.quantity,
        unit=request.unit,
        purchased=request.purchased,
        priority=request.priority,
        notes=request.notes,
    )
    return item


@router.get("/shopping", response_model=List[schemas.ShoppingItemOut], tags=["shopping"])
def get_items(
    user_id: str,
    purchased_only: Optional[bool] = None,
    db: Session = Depends(get_db),
):
    svc = ShoppingService(db)
    return svc.get_items(user_id=user_id, purchased_only=purchased_only)


@router.put("/shopping/{item_id}", response_model=schemas.ShoppingItemOut, tags=["shopping"])
def update_item(item_id: str, request: schemas.ShoppingItemUpdate, db: Session = Depends(get_db)):
    svc = ShoppingService(db)
    item = svc.update_item(
        item_id=item_id,
        product_name=request.product_name,
        brand=request.brand,
        quantity=request.quantity,
        unit=request.unit,
        purchased=request.purchased,
        priority=request.priority,
        notes=request.notes,
    )
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    return item


@router.delete("/shopping/{item_id}", tags=["shopping"])
def delete_item(item_id: str, db: Session = Depends(get_db)):
    svc = ShoppingService(db)
    if not svc.delete_item(item_id):
        raise HTTPException(status_code=404, detail="Item not found")
    return {"detail": "Item deleted"}


@router.post("/shopping/{item_id}/toggle", response_model=schemas.ShoppingItemOut, tags=["shopping"])
def toggle_item(item_id: str, db: Session = Depends(get_db)):
    svc = ShoppingService(db)
    item = svc.toggle_purchased(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    return item


@router.post("/shopping/from-scan", response_model=List[schemas.ShoppingItemOut], tags=["shopping"])
def add_from_scan(
    user_id: str,
    scan_id: str,
    db: Session = Depends(get_db),
):
    svc = ShoppingService(db)
    return svc.add_from_scan(user_id=user_id, scan_id=scan_id)
