"""Ingredient lookup and search endpoints."""

from typing import List

from fastapi import APIRouter, HTTPException, Query
from services.ingredient_service import IngredientService
from schemas import scan as schemas

router = APIRouter()
ingredient_service = IngredientService()


# NOTE: /search must be declared before /{ingredient_id} so it isn't captured as an id.
@router.get("/search", response_model=List[schemas.IngredientOut], tags=["ingredients"])
def search_ingredients(q: str = Query(..., min_length=1), limit: int = Query(20, le=100)):
    """Search the ingredient knowledge base by name, E/INS number or alias."""
    results = ingredient_service.search(q)
    return results[:limit]


@router.get("/all", response_model=List[schemas.IngredientOut], tags=["ingredients"])
def list_ingredients(limit: int = Query(100, le=500)):
    """List knowledge-base ingredients."""
    return ingredient_service.list_all()[:limit]


@router.get("/{ingredient_id}", response_model=schemas.IngredientOut, tags=["ingredients"])
def get_ingredient(ingredient_id: str):
    ing = ingredient_service.get(ingredient_id)
    if not ing:
        raise HTTPException(status_code=404, detail="Ingredient not found")
    return ing
