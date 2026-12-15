"""NOVA classification service: ultra-processing level (1-4).

NOVA is a scientifically established food classification system
(Monteiro et al., Public Health Nutrition, 2019) that groups foods by
the extent and purpose of industrial processing. Unlike arbitrary
"health scores", NOVA classifies by processing, not by nutrients.

Groups:
  1. Unprocessed or minimally processed foods
  2. Processed culinary ingredients
  3. Processed foods
  4. Ultra-processed food and drink products
"""

import re
from typing import Optional, List

NOVA_INFO = {
    1: {
        "label": "Unprocessed / Minimally Processed",
        "short": "Whole food",
        "description": (
            "Parts of plants or animals, or foods made from them, with minimal "
            "processing (cleaning, freezing, drying, fermentation). Examples: fresh "
            "fruit, vegetables, eggs, plain milk, plain meat, rice, lentils."
        ),
        "color": "good",
    },
    2: {
        "label": "Processed Culinary Ingredient",
        "short": "Cooking ingredient",
        "description": (
            "Substances extracted from whole foods used to prepare dishes: oils, "
            "butter, sugar, salt, honey, vinegar. These are not meant to be consumed alone."
        ),
        "color": "neutral",
    },
    3: {
        "label": "Processed Food",
        "short": "Processed",
        "description": (
            "Made by adding salt, sugar, oil, or other ingredients to whole foods. "
            "Examples: canned vegetables with salt, salted nuts, bread, cheese."
        ),
        "color": "caution",
    },
    4: {
        "label": "Ultra-Processed",
        "short": "Ultra-processed",
        "description": (
            "Industrial formulations with ingredients rarely used in kitchens "
            "(extracts, isolates, hydrogenated oils, flavour enhancers, artificial colours). "
            "Examples: soft drinks, packaged snacks, instant noodles, reconstituted meat products. "
            "Higher consumption is associated with some health risks in observational studies, "
            "but occasional consumption is not inherently dangerous."
        ),
        "color": "warning",
    },
}


# Markers that indicate ultra-processing (group 4)
ULTRA_PROCESSED_MARKERS = [
    # Isolates and derivatives
    r"isolate", r"hydroly[sz]ed", r"hydrogenated", r"modified starch",
    r"maltodextrin", r"dextrose", r"glucose syrup", r"high[- ]fructose",
    r"invert sugar", r"protein isolate", r"whey protein",
    # Flavour and texture agents
    r"flavou?r enhancer", r"artificial flavou?r", r"natural flavou?r",
    r"monosodium glutamate", r"\bmsg\b", r"disodium",
    r"emulsifier", r"stabilizer", r"stabiliser", r"thickener",
    r"anti[- ]?caking", r"humectant", r"bulking agent",
    # Colours and sweeteners
    r"artificial colou?r", r"tartrazine", r"aspartame", r"acesulfame",
    r"sucralose", r"saccharin", r"caramel colou?r",
    # Preservatives with E-numbers
    r"\bE\d{3}\b", r"\bINS\s*\d{3}\b",
    # Other markers
    r"non[- ]dairy creamer", r"instant\b", r"carbonated", r"energy drink",
]

# Markers for minimal processing
WHOLE_FOOD_MARKERS = [
    r"^\s*(water|salt|sugar)\s*$",
]


class NovaService:
    """Classifies ingredients into NOVA processing groups (1-4)."""

    def __init__(self):
        self._compiled_ultra = [re.compile(m, re.IGNORECASE) for m in ULTRA_PROCESSED_MARKERS]

    def classify(
        self,
        ingredients: Optional[List[str]] = None,
        ingredients_text: Optional[str] = None,
        additives_count: int = 0,
    ) -> dict:
        """Classify a product's processing level.

        Returns a dict with nova_group (1-4), label, description, markers found,
        and confidence (0-100).
        """
        text = ingredients_text or ""
        if ingredients:
            text += " " + ", ".join(ingredients)
        text_lower = text.lower().strip()

        # Count ultra-processed markers
        markers_found: List[str] = []
        for pattern in self._compiled_ultra:
            m = pattern.search(text_lower)
            if m:
                markers_found.append(m.group(0))

        # Deduplicate
        markers_found = sorted(set(markers_found))

        # Heuristics
        if additives_count >= 1 or len(markers_found) >= 2:
            group = 4
            confidence = min(95, 60 + len(markers_found) * 10 + additives_count * 5)
        elif len(markers_found) == 1:
            group = 4
            confidence = 55
        elif text_lower:
            # Has ingredients but no ultra markers -> processed or culinary
            if any(k in text_lower for k in ["salt", "sugar", "oil", "butter", "vinegar"]):
                group = 3
            else:
                group = 2
            confidence = 50
        else:
            # No text at all - can't classify
            return {
                "nova_group": None,
                "label": "Unknown",
                "short": "Not enough data",
                "description": "Not enough label text to classify processing level.",
                "markers": [],
                "confidence": 0,
                "color": "neutral",
            }

        # If truly minimal (single whole-food ingredient)
        words = [w for w in re.split(r"[,;]", text_lower) if w.strip()]
        if group >= 3 and len(words) == 1 and not markers_found:
            group = 1
            confidence = 60

        info = NOVA_INFO[group]
        return {
            "nova_group": group,
            "label": info["label"],
            "short": info["short"],
            "description": info["description"],
            "markers": markers_found[:8],
            "confidence": confidence,
            "color": info["color"],
        }
