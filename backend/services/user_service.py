"""User service: manages users and dietary profiles."""

from typing import List, Optional

from sqlalchemy.orm import Session

from models import scan as scan_models
from models import user as models
from schemas import user as schemas


class UserService:
    def __init__(self, db: Session):
        self.db = db

    def get_or_create_user(self, user_id: str, email: Optional[str] = None, name: Optional[str] = None, language: str = "en") -> models.User:
        user = self.db.query(models.User).filter(models.User.id == user_id).first()
        if not user:
            user = models.User(id=user_id, email=email, name=name, language=language)
            self.db.add(user)
            self.db.commit()
            self.db.refresh(user)
        return user

    def get_user(self, user_id: str) -> Optional[models.User]:
        return self.db.query(models.User).filter(models.User.id == user_id).first()

    def update_user(self, user_id: str, **kwargs) -> Optional[models.User]:
        user = self.get_user(user_id)
        if not user:
            return None
        for key, value in kwargs.items():
            if hasattr(user, key):
                setattr(user, key, value)
        self.db.commit()
        self.db.refresh(user)
        return user

    def get_or_create_dietary_profile(self, user_id: str) -> models.DietaryProfile:
        profile = (
            self.db.query(models.DietaryProfile)
            .filter(models.DietaryProfile.user_id == user_id)
            .first()
        )
        if not profile:
            import uuid
            profile = models.DietaryProfile(id=str(uuid.uuid4()), user_id=user_id)
            self.db.add(profile)
            self.db.commit()
            self.db.refresh(profile)
        return profile

    def update_dietary_profile(self, user_id: str, **kwargs) -> Optional[models.DietaryProfile]:
        import json
        profile = self.get_or_create_dietary_profile(user_id)
        for key, value in kwargs.items():
            if value is None:
                continue  # partial update: don't wipe existing values
            if not hasattr(profile, key):
                continue
            # custom_* columns store JSON text
            if key in ("custom_allergens", "custom_avoid_ingredients") and not isinstance(value, str):
                value = json.dumps(value)
            setattr(profile, key, value)
        self.db.commit()
        self.db.refresh(profile)
        return profile

    def get_dietary_profile(self, user_id: str) -> Optional[models.DietaryProfile]:
        return (
            self.db.query(models.DietaryProfile)
            .filter(models.DietaryProfile.user_id == user_id)
            .first()
        )

    def get_user_scans(self, user_id: str) -> list:
        return (
            self.db.query(scan_models.Scan)
            .filter(scan_models.Scan.user_id == user_id)
            .order_by(scan_models.Scan.created_at.desc())
            .all()
        )

    def delete_user(self, user_id: str) -> bool:
        user = self.get_user(user_id)
        if not user:
            return False
        self.db.delete(user)
        self.db.commit()
        return True

