"""OCR service with a modular interface. Supports easyocr, paddleocr or tesseract."""

from typing import List, Tuple, Optional

from app.core.config import settings


class OCRResult:
    def __init__(self, text: str, confidence: Optional[float], box: Optional[Tuple[int, int, int, int]]):
        self.text = text
        self.confidence = confidence
        self.box = box  # (x1, y1, x2, y2)


# Cache OCR readers per (engine, languages) so expensive models load only once.
# EasyOCR readers hold hundreds of MB of model weights; re-creating them per
# request can exhaust memory and crash the server.
_READER_CACHE = {}


def _get_cached_reader(key, factory):
    if key not in _READER_CACHE:
        _READER_CACHE[key] = factory()
    return _READER_CACHE[key]


class OCRService:
    """Abstracts the OCR engine behind a common interface."""

    # EasyOCR language codes supported for Indian labels
    SUPPORTED_LANGUAGES = {
        "en": "English",
        "hi": "Hindi",
        "mr": "Marathi",
        "ta": "Tamil",
        "te": "Telugu",
        "kn": "Kannada",
        "bn": "Bengali",
        "gu": "Gujarati",
        "ml": "Malayalam",
    }

    def __init__(self, engine: Optional[str] = None, languages: Optional[List[str]] = None):
        self.engine = engine or settings.OCR_ENGINE
        self._languages_override = languages
        self._reader = None

    def _languages(self) -> List[str]:
        """Resolve OCR languages, always including English."""
        if self._languages_override:
            langs = list(self._languages_override)
        else:
            langs = [l.strip() for l in (settings.OCR_LANGUAGES or "en").split(",") if l.strip()]
        if "en" not in langs:
            langs.insert(0, "en")
        # Keep only supported codes, dedupe, English first
        seen = []
        for l in langs:
            if l in self.SUPPORTED_LANGUAGES and l not in seen:
                seen.append(l)
        seen.sort(key=lambda l: 0 if l == "en" else 1)
        return seen or ["en"]

    def _get_reader(self):
        if self._reader is not None:
            return self._reader
        key = (self.engine, tuple(self._languages()))
        if self.engine == "easyocr":
            def factory():
                import easyocr
                return easyocr.Reader(list(key[1]), gpu=False, verbose=False)
            self._reader = _get_cached_reader(key, factory)
        elif self.engine == "paddleocr":
            def factory():
                from paddleocr import PaddleOCR
                return PaddleOCR(use_angle_cls=True, lang="en", show_log=False)
            self._reader = _get_cached_reader(key, factory)
        elif self.engine == "tesseract":
            self._reader = "tesseract"
        else:
            raise ValueError(f"Unsupported OCR engine: {self.engine}")
        return self._reader

    def extract_text(self, image_path: str) -> List[OCRResult]:
        """Extract text regions from an image."""
        reader = self._get_reader()
        results: List[OCRResult] = []

        if self.engine == "easyocr":
            raw = reader.readtext(image_path)
            for box, text, conf in raw:
                x_coords = [p[0] for p in box]
                y_coords = [p[1] for p in box]
                results.append(
                    OCRResult(
                        text=text,
                        confidence=float(conf),
                        box=(int(min(x_coords)), int(min(y_coords)), int(max(x_coords)), int(max(y_coords))),
                    )
                )
        elif self.engine == "paddleocr":
            raw = reader.ocr(image_path, cls=True)
            for page in raw or []:
                if not page:
                    continue
                for line in page:
                    box, (text, conf) = line
                    x_coords = [p[0] for p in box]
                    y_coords = [p[1] for p in box]
                    results.append(
                        OCRResult(
                            text=text,
                            confidence=float(conf),
                            box=(int(min(x_coords)), int(min(y_coords)), int(max(x_coords)), int(max(y_coords))),
                        )
                    )
        elif self.engine == "tesseract":
            import pytesseract
            from PIL import Image
            image = Image.open(image_path)
            data = pytesseract.image_to_data(image, output_type=pytesseract.Output.DICT)
            n_boxes = len(data["text"])
            for i in range(n_boxes):
                text = data["text"][i].strip()
                if not text:
                    continue
                conf = float(data["conf"][i]) if data["conf"][i] != "-1" else None
                results.append(
                    OCRResult(
                        text=text,
                        confidence=(conf / 100.0) if conf is not None else None,
                        box=(
                            int(data["left"][i]),
                            int(data["top"][i]),
                            int(data["left"][i] + data["width"][i]),
                            int(data["top"][i] + data["height"][i]),
                        ),
                    )
                )

        # Order regions in natural reading order (top-to-bottom, left-to-right)
        # so multi-line ingredient lists reconstruct correctly.
        return self._sort_reading_order(results)

    @staticmethod
    def _sort_reading_order(results: List["OCRResult"]) -> List["OCRResult"]:
        """Sort OCR regions by reading order using their bounding boxes.

        Regions are grouped into lines with a vertical tolerance, then each
        line is ordered left-to-right.
        """
        if not results:
            return results

        def top(r):
            return r.box[1] if r.box else 0

        def left(r):
            return r.box[0] if r.box else 0

        # Use the median box height as the line-grouping tolerance
        heights = [r.box[3] - r.box[1] for r in results if r.box]
        tolerance = max(10, int(sum(heights) / len(heights) * 0.6)) if heights else 20

        ordered = sorted(results, key=lambda r: (top(r), left(r)))
        lines = []
        current = []
        current_top = None
        for r in ordered:
            t = top(r)
            if current_top is None or abs(t - current_top) <= tolerance:
                current.append(r)
                if current_top is None:
                    current_top = t
            else:
                lines.append(sorted(current, key=left))
                current = [r]
                current_top = t
        if current:
            lines.append(sorted(current, key=left))
        return [r for line in lines for r in line]

    def extract_full_text(self, image_path: str) -> str:
        """Return all OCR text joined into a single string (raw output preserved)."""
        results = self.extract_text(image_path)
        return "\n".join(r.text for r in results if r.text)
