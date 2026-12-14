"""Expiry tracking endpoints."""

from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database.session import SessionLocal
from schemas import scan as schemas
from services.shopping_service import ExpiryService

router = APIRouter()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.post("/expiry", response_model=schemas.ExpiryItemOut, tags=["expiry"])
def add_item(request: schemas.ExpiryItemCreate, db: Session = Depends(get_db)):
    svc = ExpiryService(db)
    item = svc.add_item(
        user_id=request.user_id,
        product_name=request.product_name,
        brand=request.brand,
        expiry_date=request.expiry_date,
        notified=request.notified,
        scan_id=request.scan_id,
    )
    return item


@router.get("/expiry", response_model=List[schemas.ExpiryItemOut], tags=["expiry"])
def get_items(
    user_id: str,
    include_expired: bool = True,
    db: Session = Depends(get_db),
):
    svc = ExpiryService(db)
    return svc.get_items(user_id=user_id, include_expired=include_expired)


@router.put("/expiry/{item_id}", response_model=schemas.ExpiryItemOut, tags=["expiry"])
def update_item(item_id: str, request: schemas.ExpiryItemUpdate, db: Session = Depends(get_db)):
    svc = ExpiryService(db)
    item = svc.update_item(
        item_id=item_id,
        product_name=request.product_name,
        brand=request.brand,
        expiry_date=request.expiry_date,
        notified=request.notified,
        scan_id=request.scan_id,
    )
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    return item


@router.delete("/expiry/{item_id}", tags=["expiry"])
def delete_item(item_id: str, db: Session = Depends(get_db)):
    svc = ExpiryService(db)
    if not svc.delete_item(item_id):
        raise HTTPException(status_code=404, detail="Item not found")
    return {"detail": "Item deleted"}


@router.get("/expiry/expiring-soon", response_model=List[schemas.ExpiryItemOut], tags=["expiry"])
def get_expiring_soon(user_id: str, days: int = 3, db: Session = Depends(get_db)):
    svc = ExpiryService(db)
    return svc.get_expiring_soon(user_id=user_id, days=days)


@router.post("/expiry/from-scan", response_model=schemas.ExpiryItemOut, tags=["expiry"])
def add_from_scan(
    user_id: str,
    scan_id: str,
    expiry_date: date,
    db: Session = Depends(get_db),
):
    svc = ExpiryService(db)
    item = svc.add_from_scan(user_id=user_id, scan_id=scan_id, expiry_date=expiry_date)
    if not item:
        raise HTTPException(status_code=404, detail="Scan not found or missing product name")
    return item
