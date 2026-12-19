"""Shopping service: shopping list and expiry tracking."""

import uuid
from datetime import date
from typing import List, Optional

from sqlalchemy.orm import Session

from models import scan as scan_models
from models import user as models


class ShoppingService:
    def __init__(self, db: Session):
        self.db = db

    def add_item(
        self,
        user_id: str,
        product_name: str,
        brand: Optional[str] = None,
        quantity: int = 1,
        unit: Optional[str] = None,
        purchased: bool = False,
        priority: str = "medium",
        notes: Optional[str] = None,
    ) -> models.ShoppingItem:
        item = models.ShoppingItem(
            id=str(uuid.uuid4()),
            user_id=user_id,
            product_name=product_name,
            brand=brand,
            quantity=quantity,
            unit=unit,
            purchased=purchased,
            priority=priority,
            notes=notes,
        )
        self.db.add(item)
        self.db.commit()
        self.db.refresh(item)
        return item

    def get_items(self, user_id: str, purchased_only: Optional[bool] = None) -> List[models.ShoppingItem]:
        query = self.db.query(models.ShoppingItem).filter(models.ShoppingItem.user_id == user_id)
        if purchased_only is not None:
            query = query.filter(models.ShoppingItem.purchased == purchased_only)
        return query.order_by(models.ShoppingItem.created_at.desc()).all()

    def update_item(self, item_id: str, **kwargs) -> Optional[models.ShoppingItem]:
        item = self.db.query(models.ShoppingItem).filter(models.ShoppingItem.id == item_id).first()
        if not item:
            return None
        for key, value in kwargs.items():
            if value is not None and hasattr(item, key):
                setattr(item, key, value)
        self.db.commit()
        self.db.refresh(item)
        return item

    def delete_item(self, item_id: str) -> bool:
        item = self.db.query(models.ShoppingItem).filter(models.ShoppingItem.id == item_id).first()
        if not item:
            return False
        self.db.delete(item)
        self.db.commit()
        return True

    def toggle_purchased(self, item_id: str) -> Optional[models.ShoppingItem]:
        item = self.db.query(models.ShoppingItem).filter(models.ShoppingItem.id == item_id).first()
        if not item:
            return None
        item.purchased = not item.purchased
        self.db.commit()
        self.db.refresh(item)
        return item

    def add_from_scan(self, user_id: str, scan_id: str) -> List[models.ShoppingItem]:
        """Add all ingredients from a scan to the shopping list."""
        scan = (
            self.db.query(scan_models.Scan)
            .filter(scan_models.Scan.id == scan_id)
            .first()
        )
        if not scan:
            return []

        ingredients = (
            self.db.query(scan_models.ExtractedIngredient)
            .filter(scan_models.ExtractedIngredient.scan_id == scan_id)
            .all()
        )

        items = []
        for ing in ingredients:
            existing = (
                self.db.query(models.ShoppingItem)
                .filter(
                    models.ShoppingItem.user_id == user_id,
                    models.ShoppingItem.product_name.ilike(f"%{ing.raw_name}%"),
                    models.ShoppingItem.purchased == False,
                )
                .first()
            )
            if not existing:
                item = models.ShoppingItem(
                    id=str(uuid.uuid4()),
                    user_id=user_id,
                    product_name=ing.raw_name,
                    quantity=1,
                    unit="pcs",
                )
                self.db.add(item)
                items.append(item)

        if items:
            self.db.commit()
        return items


class ExpiryService:
    def __init__(self, db: Session):
        self.db = db

    def add_item(
        self,
        user_id: str,
        product_name: str,
        expiry_date: date,
        brand: Optional[str] = None,
        notified: bool = False,
        scan_id: Optional[str] = None,
    ) -> models.ExpiryItem:
        item = models.ExpiryItem(
            id=str(uuid.uuid4()),
            user_id=user_id,
            product_name=product_name,
            brand=brand,
            expiry_date=expiry_date,
            notified=notified,
            scan_id=scan_id,
        )
        item.update_days_remaining()
        self.db.add(item)
        self.db.commit()
        self.db.refresh(item)
        return item

    def get_items(self, user_id: str, include_expired: bool = True) -> List[models.ExpiryItem]:
        query = self.db.query(models.ExpiryItem).filter(models.ExpiryItem.user_id == user_id)
        items = query.order_by(models.ExpiryItem.expiry_date.asc()).all()
        for item in items:
            item.update_days_remaining()
        self.db.commit()
        if not include_expired:
            items = [i for i in items if (i.days_remaining or 0) >= 0]
        return items

    def update_item(self, item_id: str, **kwargs) -> Optional[models.ExpiryItem]:
        item = self.db.query(models.ExpiryItem).filter(models.ExpiryItem.id == item_id).first()
        if not item:
            return None
        for key, value in kwargs.items():
            if value is not None and hasattr(item, key):
                setattr(item, key, value)
        item.update_days_remaining()
        self.db.commit()
        self.db.refresh(item)
        return item

    def delete_item(self, item_id: str) -> bool:
        item = self.db.query(models.ExpiryItem).filter(models.ExpiryItem.id == item_id).first()
        if not item:
            return False
        self.db.delete(item)
        self.db.commit()
        return True

    def get_expiring_soon(self, user_id: str, days: int = 3) -> List[models.ExpiryItem]:
        """Get items expiring within the given number of days."""
        items = self.get_items(user_id)
        return [i for i in items if i.days_remaining is not None and 0 <= i.days_remaining <= days]

    def add_from_scan(self, user_id: str, scan_id: str, expiry_date: date) -> Optional[models.ExpiryItem]:
        """Add a product from a scan to expiry tracker."""
        scan = (
            self.db.query(scan_models.Scan)
            .filter(scan_models.Scan.id == scan_id)
            .first()
        )
        if not scan:
            return None

        item = models.ExpiryItem(
            id=str(uuid.uuid4()),
            user_id=user_id,
            product_name=scan.product_name or "Scanned product",
            brand=scan.brand,
            expiry_date=expiry_date,
            scan_id=scan_id,
        )
        item.update_days_remaining()
        self.db.add(item)
        self.db.commit()
        self.db.refresh(item)
        return item

