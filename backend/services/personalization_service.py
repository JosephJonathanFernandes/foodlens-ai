"""Personalization service: analyzes scans against user dietary profiles
and generates personalized warnings, substitutions, and safety scores."""

import json
import re
from typing import Any, Dict, List, Optional

from models import scan as models
from models import user as user_models


class PersonalizationService:
    def __init__(self, db):
        self.db = db

    def analyze_scan(
        self,
        scan_id: str,
        user_id: Optional[str] = None,
    ) -> dict:
        """Analyze a scan against user dietary profile and return personalized results."""
        scan = (
            self.db.query(models.Scan)
            .filter(models.Scan.id == scan_id)
            .first()
        )
        if not scan:
            return {}

        dietary_profile = None
        if user_id:
            dietary_profile = (
                self.db.query(user_models.DietaryProfile)
                .filter(user_models.DietaryProfile.user_id == user_id)
                .first()
            )

        ingredients = (
            self.db.query(models.ExtractedIngredient)
            .filter(models.ExtractedIngredient.scan_id == scan_id)
            .all()
        )
        allergens = (
            self.db.query(models.ExtractedAllergen)
            .filter(models.ExtractedAllergen.scan_id == scan_id)
            .all()
        )
        nutrition = (
            self.db.query(models.ExtractedNutrition)
            .filter(models.ExtractedNutrition.scan_id == scan_id)
            .all()
        )
        claims = (
            self.db.query(models.ExtractedClaim)
            .filter(models.ExtractedClaim.scan_id == scan_id)
            .all()
        )

        warnings: List[dict] = []
        safety_score = 100

        # Build user avoidance sets
        avoid_allergens = set()
        avoid_ingredients = set()
        dietary_flags = []

        if dietary_profile:
            if dietary_profile.avoid_milk:
                avoid_allergens.add("milk")
            if dietary_profile.avoid_peanuts:
                avoid_allergens.add("peanuts")
            if dietary_profile.avoid_tree_nuts:
                avoid_allergens.add("tree_nuts")
            if dietary_profile.avoid_soy:
                avoid_allergens.add("soy")
            if dietary_profile.avoid_wheat:
                avoid_allergens.add("wheat")
            if dietary_profile.avoid_eggs:
                avoid_allergens.add("eggs")
            if dietary_profile.avoid_fish:
                avoid_allergens.add("fish")
            if dietary_profile.avoid_crustaceans:
                avoid_allergens.add("crustaceans")
            if dietary_profile.avoid_sesame:
                avoid_allergens.add("sesame")
            if dietary_profile.avoid_mustard:
                avoid_allergens.add("mustard")
            if dietary_profile.avoid_gluten:
                avoid_allergens.add("gluten")
            avoid_ingredients.update(dietary_profile.get_custom_allergens())
            avoid_ingredients.update(dietary_profile.get_custom_avoid_ingredients())

            if dietary_profile.is_vegan:
                dietary_flags.append("vegan")
            if dietary_profile.is_vegetarian:
                dietary_flags.append("vegetarian")
            if dietary_profile.is_halal:
                dietary_flags.append("halal")
            if dietary_profile.is_kosher:
                dietary_flags.append("kosher")
            if dietary_profile.is_low_sugar:
                dietary_flags.append("low_sugar")
            if dietary_profile.is_low_sodium:
                dietary_flags.append("low_sodium")
            if dietary_profile.is_low_fat:
                dietary_flags.append("low_fat")
            if dietary_profile.is_high_protein:
                dietary_flags.append("high_protein")
            if dietary_profile.is_diabetes_friendly:
                dietary_flags.append("diabetes_friendly")

        # Analyze allergens against user profile
        for allergen in allergens:
            flag = self._check_allergen(allergen, avoid_allergens, dietary_flags)
            if flag:
                warnings.append(flag)
                if flag["severity"] == "warning":
                    safety_score -= 15
                elif flag["severity"] == "caution":
                    safety_score -= 7

        # Analyze ingredients against user profile
        for ing in ingredients:
            flag = self._check_ingredient(ing, avoid_ingredients, dietary_flags)
            if flag:
                warnings.append(flag)
                if flag["severity"] == "warning":
                    safety_score -= 10
                elif flag["severity"] == "caution":
                    safety_score -= 5

        # Analyze nutrition against dietary goals
        nutrition_flags = self._check_nutrition(nutrition, dietary_flags)
        warnings.extend(nutrition_flags)
        for f in nutrition_flags:
            if f["severity"] == "warning":
                safety_score -= 10
            elif f["severity"] == "caution":
                safety_score -= 5

        safety_score = max(0, min(100, safety_score))

        # Build response
        result = {
            "scan_id": scan_id,
            "product_name": scan.product_name,
            "brand": scan.brand,
            "language": (scan.report.language if scan.report else None) or "en",
            "ingredients": [
                {
                    "raw_name": ing.raw_name,
                    "matched": ing.matched,
                    "confidence": ing.confidence,
                    "kb_id": ing.kb_id,
                }
                for ing in ingredients
            ],
            "allergens": [
                {
                    "allergen": a.allergen,
                    "declared": a.declared,
                    "warning_type": a.warning_type,
                    "matched_keywords": json.loads(a.matched_keywords) if a.matched_keywords else [],
                }
                for a in allergens
            ],
            "nutrition": [
                {
                    "nutrient": n.nutrient,
                    "value": n.value,
                    "unit": n.unit,
                    "basis": n.basis,
                    "normalized_value": n.normalized_value,
                }
                for n in nutrition
            ],
            "claims": [
                {
                    "claim": c.claim,
                    "meaning": c.meaning,
                    "caveat": c.caveat,
                    "verified": c.verified,
                }
                for c in claims
            ],
            "warnings": warnings,
            "summary": scan.report.summary if scan.report else None,
            "safety_score": safety_score,
        }

        # Add substitutions if user has a dietary profile
        if dietary_profile and scan.product_name:
            # Try to find product by name/barcode
            product = (
                self.db.query(user_models.Product)
                .filter(user_models.Product.product_name == scan.product_name)
                .first()
            )
            if product:
                from services.product_service import ProductService
                ps = ProductService(self.db)
                subs = ps.auto_suggest_substitutions(product.id, dietary_profile)
                result["substitutions"] = subs

        return result

    def _check_allergen(self, allergen: models.ExtractedAllergen, avoid_allergens: set, dietary_flags: list) -> Optional[dict]:
        allergen_lower = allergen.allergen.lower()
        warning_type = allergen.warning_type or "declared"

        # Check if this allergen is in user's avoidance list
        if allergen_lower in avoid_allergens:
            if warning_type in ("declared", "may_contain"):
                return {
                    "ingredient_name": allergen.allergen,
                    "reason": f"Contains {allergen.allergen} which you avoid",
                    "severity": "warning" if warning_type == "declared" else "caution",
                    "message": f"⚠️ Contains {allergen.allergen} — avoid based on your dietary profile.",
                }

        # Check cross-contamination warnings
        if warning_type == "cross_contamination" and allergen_lower in avoid_allergens:
            return {
                "ingredient_name": allergen.allergen,
                "reason": f"May contain traces of {allergen.allergen}",
                "severity": "caution",
                "message": f"⚠️ May contain traces of {allergen.allergen}.",
            }

        return None

    def _check_ingredient(self, ing: models.ExtractedIngredient, avoid_ingredients: set, dietary_flags: list) -> Optional[dict]:
        raw_lower = ing.raw_name.lower()

        # Check custom avoided ingredients
        for avoid in avoid_ingredients:
            if avoid.lower() in raw_lower:
                return {
                    "ingredient_name": ing.raw_name,
                    "reason": f"Contains {avoid} which you avoid",
                    "severity": "warning",
                    "message": f"⚠️ Contains {avoid} — avoid based on your dietary profile.",
                }

        # Vegan checks
        if "vegan" in dietary_flags:
            non_vegan_terms = [
                "milk", "dairy", "casein", "whey", "lactose", "egg", "albumen",
                "honey", "gelatin", "beef", "pork", "chicken", "fish", "meat",
                "lanolin", "carmine", "isinglass",
            ]
            for term in non_vegan_terms:
                if term in raw_lower:
                    return {
                        "ingredient_name": ing.raw_name,
                        "reason": "Contains animal-derived ingredient",
                        "severity": "caution",
                        "message": f"⚠️ {ing.raw_name} may not be vegan.",
                    }
                    break

        # Halal checks
        if "halal" in dietary_flags:
            non_halal_terms = ["pork", "bacon", "ham", "alcohol", "wine", "beer", "gelatin"]
            for term in non_halal_terms:
                if term in raw_lower:
                    return {
                        "ingredient_name": ing.raw_name,
                        "reason": "May not be halal",
                        "severity": "caution",
                        "message": f"⚠️ {ing.raw_name} may not be halal.",
                    }
                    break

        return None

    def _check_nutrition(self, nutrition: list, dietary_flags: list) -> List[dict]:
        flags = []

        nutrition_dict = {}
        for n in nutrition:
            nutrition_dict[n.nutrient] = n

        # Sugar check
        if "low_sugar" in dietary_flags or "diabetes_friendly" in dietary_flags:
            sugar = nutrition_dict.get("sugar") or nutrition_dict.get("total_sugars")
            added_sugar = nutrition_dict.get("added_sugars")
            if sugar and sugar.value:
                try:
                    val = float(sugar.value.replace(",", "."))
                    if val > 10:  # >10g per serving is high
                        flags.append({
                            "ingredient_name": "Total Sugars",
                            "reason": "High sugar content",
                            "severity": "warning" if val > 20 else "caution",
                            "message": f"⚠️ High sugar: {sugar.value} {sugar.unit or 'g'} per serving.",
                        })
                except (ValueError, AttributeError):
                    pass
            if added_sugar and added_sugar.value:
                try:
                    val = float(added_sugar.value.replace(",", "."))
                    if val > 5:
                        flags.append({
                            "ingredient_name": "Added Sugars",
                            "reason": "High added sugar content",
                            "severity": "warning" if val > 10 else "caution",
                            "message": f"⚠️ Added sugars: {added_sugar.value} {added_sugar.unit or 'g'} per serving.",
                        })
                except (ValueError, AttributeError):
                    pass

        # Sodium check
        if "low_sodium" in dietary_flags:
            sodium = nutrition_dict.get("sodium")
            if sodium and sodium.value:
                try:
                    val = float(sodium.value.replace(",", "."))
                    if val > 400:  # >400mg per serving is high
                        flags.append({
                            "ingredient_name": "Sodium",
                            "reason": "High sodium content",
                            "severity": "warning" if val > 800 else "caution",
                            "message": f"⚠️ High sodium: {sodium.value} {sodium.unit or 'mg'} per serving.",
                        })
                except (ValueError, AttributeError):
                    pass

        # Fat check
        if "low_fat" in dietary_flags:
            fat = nutrition_dict.get("fat")
            if fat and fat.value:
                try:
                    val = float(fat.value.replace(",", "."))
                    if val > 15:
                        flags.append({
                            "ingredient_name": "Total Fat",
                            "reason": "High fat content",
                            "severity": "caution",
                            "message": f"⚠️ High fat: {fat.value} {fat.unit or 'g'} per serving.",
                        })
                except (ValueError, AttributeError):
                    pass

        return flags

