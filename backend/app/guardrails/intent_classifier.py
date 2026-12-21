"""Local TF-IDF + Logistic Regression intent classifier loader with graceful fallback."""

from __future__ import annotations

from pathlib import Path
from typing import Optional

import joblib

from app.core.config import get_settings
from app.core.logging import get_logger
from app.schemas.guardrails import GuardrailLabel

logger = get_logger(__name__)

RAW_LABEL_MAP: dict[str, GuardrailLabel] = {
    "educational": GuardrailLabel.EDUCATIONAL,
    "non_educational": GuardrailLabel.NON_EDUCATIONAL,
    "ambiguous": GuardrailLabel.AMBIGUOUS,
    "unsafe": GuardrailLabel.UNSAFE,
    "prompt_injection": GuardrailLabel.PROMPT_INJECTION,
}


class IntentClassifier:
    """Wraps the locally trained scikit-learn intent classifier pipeline."""

    def __init__(self, model_path: Optional[str] = None) -> None:
        self._model_path = Path(model_path or get_settings().intent_model_path)
        self._pipeline = None
        self._loaded = False

    def load(self) -> bool:
        if self._loaded:
            return self._pipeline is not None
        self._loaded = True
        if not self._model_path.exists():
            logger.info("Intent classifier model not found at %s; using deterministic rules", self._model_path)
            return False
        try:
            self._pipeline = joblib.load(self._model_path)
            logger.info("Loaded local intent classifier from %s", self._model_path)
            return True
        except Exception as exc:
            logger.warning("Failed to load intent classifier: %s", exc)
            self._pipeline = None
            return False

    @property
    def is_available(self) -> bool:
        return self.load()

    def predict(self, text: str) -> Optional[tuple[GuardrailLabel, float]]:
        """Predict intent label and confidence. Returns None if model unavailable."""
        if not self.load() or self._pipeline is None:
            return None
        try:
            raw_pred = str(self._pipeline.predict([text])[0]).strip().lower()
            label = RAW_LABEL_MAP.get(raw_pred, GuardrailLabel.AMBIGUOUS)
            confidence = 0.7
            if hasattr(self._pipeline, "predict_proba"):
                probs = self._pipeline.predict_proba([text])[0]
                confidence = float(max(probs))
            return label, round(confidence, 4)
        except Exception as exc:
            logger.warning("Intent classifier inference error: %s", exc)
            return None


_intent_classifier: Optional[IntentClassifier] = None


def get_intent_classifier() -> IntentClassifier:
    global _intent_classifier
    if _intent_classifier is None:
        _intent_classifier = IntentClassifier()
    return _intent_classifier
