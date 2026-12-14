"""Shopping service: shopping list and expiry tracking."""

from datetime import date
from typing import List, Optional

from sqlalchemy.orm import Session

from models import scan as models
from schemas import scan as schemas


class ShoppingService:
    def __init__(self, db: Session):
        self.db = db

    def add_item(self, item_data: dict) -> models.ShoppingItem:
        item = models.ShoppingItem(**item_data)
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
            if hasattr(item, key):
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
            self.db.query(models.Scan)
            .filter(models.Scan.id == scan_id)
            .first()
        )
        if not scan:
            return []

        ingredients = (
            self.db.query(models.ExtractedIngredient)
            .filter(models.ExtractedIngredient.scan_id == scan_id)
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

    def add_item(self, item_data: dict) -> models.ExpiryItem:
        item = models.ExpiryItem(**item_data)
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
            if hasattr(item, key):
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
            self.db.query(models.Scan)
            .filter(models.Scan.id == scan_id)
            .first()
        )
        if not scan or not scan.product_name:
            return None

        item = models.ExpiryItem(
            user_id=user_id,
            product_name=scan.product_name,
            brand=scan.brand,
            expiry_date=expiry_date,
            scan_id=scan_id,
        )
        item.update_days_remaining()
        self.db.add(item)
        self.db.commit()
        self.db.refresh(item)
        return item
