"""Product service: product database, barcode lookup, substitutions."""

from typing import List, Optional

from sqlalchemy.orm import Session

from models import user as models


class ProductService:
    def __init__(self, db: Session):
        self.db = db

    def get_or_create_product(
        self,
        barcode: Optional[str] = None,
        product_name: Optional[str] = None,
        brand: Optional[str] = None,
        manufacturer: Optional[str] = None,
        category: Optional[str] = None,
        ingredients_text: Optional[str] = None,
        nutrition_text: Optional[str] = None,
        allergens_text: Optional[str] = None,
        claims_text: Optional[str] = None,
        image_url: Optional[str] = None,
    ) -> models.Product:
        product = None
        if barcode:
            product = (
                self.db.query(models.Product)
                .filter(models.Product.barcode == barcode)
                .first()
            )
        if not product and product_name:
            product = (
                self.db.query(models.Product)
                .filter(models.Product.product_name == product_name)
                .first()
            )
        if not product:
            import uuid
            product = models.Product(
                id=str(uuid.uuid4()),
                barcode=barcode,
                product_name=product_name,
                brand=brand,
                manufacturer=manufacturer,
                category=category,
                ingredients_text=ingredients_text,
                nutrition_text=nutrition_text,
                allergens_text=allergens_text,
                claims_text=claims_text,
                image_url=image_url,
            )
            self.db.add(product)
            self.db.commit()
            self.db.refresh(product)
        return product

    def get_product(self, product_id: str) -> Optional[models.Product]:
        return self.db.query(models.Product).filter(models.Product.id == product_id).first()

    def get_product_by_barcode(self, barcode: str) -> Optional[models.Product]:
        return (
            self.db.query(models.Product)
            .filter(models.Product.barcode == barcode)
            .first()
        )

    def search_products(self, query: str, limit: int = 10) -> List[models.Product]:
        return (
            self.db.query(models.Product)
            .filter(
                models.Product.product_name.ilike(f"%{query}%")
                | models.Product.brand.ilike(f"%{query}%")
            )
            .limit(limit)
            .all()
        )

    def add_substitution(
        self,
        product_id: str,
        substitute_product_id: str,
        reason: Optional[str] = None,
        confidence: Optional[int] = None,
    ) -> models.ProductSubstitution:
        sub = models.ProductSubstitution(
            product_id=product_id,
            substitute_product_id=substitute_product_id,
            reason=reason,
            confidence=confidence,
        )
        self.db.add(sub)
        self.db.commit()
        self.db.refresh(sub)
        return sub

    def get_substitutions(self, product_id: str) -> List[models.ProductSubstitution]:
        return (
            self.db.query(models.ProductSubstitution)
            .filter(models.ProductSubstitution.product_id == product_id)
            .all()
        )

    def auto_suggest_substitutions(
        self,
        product_id: str,
        dietary_profile: Optional[models.DietaryProfile] = None,
    ) -> List[dict]:
        """Suggest substitute products based on dietary profile and product characteristics."""
        product = self.get_product(product_id)
        if not product:
            return []

        substitutes = []
        all_products = self.db.query(models.Product).filter(models.Product.id != product_id).all()

        for candidate in all_products:
            score = 0
            reasons = []

            # If original has allergens user avoids, find substitutes without them
            if dietary_profile:
                # Check if candidate avoids the same allergens the original might have
                if dietary_profile.avoid_milk and product.allergens_text and "milk" in product.allergens_text.lower():
                    if not candidate.allergens_text or "milk" not in candidate.allergens_text.lower():
                        score += 30
                        reasons.append("milk-free")
                if dietary_profile.avoid_peanuts and product.allergens_text and "peanut" in product.allergens_text.lower():
                    if not candidate.allergens_text or "peanut" not in candidate.allergens_text.lower():
                        score += 30
                        reasons.append("peanut-free")
                if dietary_profile.avoid_wheat and product.allergens_text and "wheat" in product.allergens_text.lower():
                    if not candidate.allergens_text or "wheat" not in candidate.allergens_text.lower():
                        score += 30
                        reasons.append("wheat-free")
                if dietary_profile.avoid_gluten and product.allergens_text and ("wheat" in product.allergens_text.lower() or "gluten" in product.allergens_text.lower()):
                    if not candidate.allergens_text or ("wheat" not in candidate.allergens_text.lower() and "gluten" not in candidate.allergens_text.lower()):
                        score += 30
                        reasons.append("gluten-free")
                if dietary_profile.is_vegan and product.ingredients_text:
                    # Simple check - if original has dairy/egg/meat, candidate without is better
                    non_vegan_terms = ["milk", "egg", "cheese", "butter", "meat", "chicken", "beef", "pork", "fish", "honey", "gelatin"]
                    product_lower = product.ingredients_text.lower()
                    candidate_lower = candidate.ingredients_text or ""
                    product_has_non_vegan = any(t in product_lower for t in non_vegan_terms)
                    candidate_has_non_vegan = any(t in candidate_lower for t in non_vegan_terms)
                    if product_has_non_vegan and not candidate_has_non_vegan:
                        score += 25
                        reasons.append("vegan-friendly")
                if dietary_profile.is_low_sugar and product.nutrition_text:
                    if "sugar" in product.nutrition_text.lower() and "sugar" not in (candidate.nutrition_text or "").lower():
                        score += 20
                        reasons.append("lower-sugar")
                if dietary_profile.is_low_sodium and product.nutrition_text:
                    if "sodium" in product.nutrition_text.lower() and "sodium" not in (candidate.nutrition_text or "").lower():
                        score += 20
                        reasons.append("lower-sodium")
                if dietary_profile.is_high_protein and product.nutrition_text:
                    if "protein" in (candidate.nutrition_text or "").lower():
                        score += 15
                        reasons.append("high-protein")

            if score > 0:
                substitutes.append({
                    "substitute_product": {
                        "id": candidate.id,
                        "product_name": candidate.product_name,
                        "brand": candidate.brand,
                        "image_url": candidate.image_url,
                        "ingredients_text": candidate.ingredients_text,
                        "nutrition_text": candidate.nutrition_text,
                        "allergens_text": candidate.allergens_text,
                    },
                    "reason": "; ".join(reasons) if reasons else "similar alternative",
                    "confidence": min(score, 100),
                })

        # Sort by confidence descending
        substitutes.sort(key=lambda x: x["confidence"], reverse=True)
        return substitutes[:5]
