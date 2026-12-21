"""Inference wrapper for versioned academic performance prediction models."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Optional

import joblib
import numpy as np

from app.core.config import get_settings
from app.core.exceptions import ConfigurationError
from app.ml.train_model import FEATURE_COLUMNS


class PerformancePredictor:
    def __init__(self, model_path: Optional[str] = None) -> None:
        self.model_path = Path(model_path or get_settings().performance_model_path)
        self.meta_path = self.model_path.with_name(f"{self.model_path.stem}_meta.json")
        self._model = None
        self._meta: dict[str, Any] = {}

    def _load(self) -> None:
        if self._model is not None:
            return
        if not self.model_path.exists():
            raise ConfigurationError(
                "Academic performance model is not trained yet",
                details="Train on sufficient labeled data using app/ml/train_model.py before requesting predictions.",
            )
        self._model = joblib.load(self.model_path)
        if self.meta_path.exists():
            self._meta = json.loads(self.meta_path.read_text(encoding="utf-8"))

    def predict(self, features: dict[str, float]) -> dict[str, Any]:
        self._load()
        prev_score = features.get("previous_exam_score")
        row = [
            float(features["study_hours_per_week"]),
            float(features["attendance_rate"]),
            float(features["avg_quiz_score"]),
            float(features["topic_completion_rate"]),
            float(features.get("revision_sessions_completed", 0)),
            float(prev_score if prev_score is not None else features["avg_quiz_score"]),
        ]
        pred = float(self._model.predict(np.array([row], dtype=float))[0])
        bounded = round(max(0.0, min(100.0, pred)), 2)
        return {
            "predicted_score": bounded,
            "model_version": self._meta.get("version", "unknown"),
            "selected_model": self._meta.get("selected_model", "unknown"),
            "features_used": FEATURE_COLUMNS,
            "disclaimer": "This is an estimated projection based on historical training data and is not a guaranteed grade.",
        }
