"""Academic performance regression training comparing Linear, Random Forest, and Gradient Boosting."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split

from app.core.config import BACKEND_ROOT

FEATURE_COLUMNS = [
    "study_hours_per_week",
    "attendance_rate",
    "avg_quiz_score",
    "topic_completion_rate",
    "revision_sessions_completed",
    "previous_exam_score",
]
TARGET_COLUMN = "final_score"
DEFAULT_PERF_MODEL_PATH = BACKEND_ROOT / "models" / "performance_regressor.joblib"
DEFAULT_PERF_META_PATH = BACKEND_ROOT / "models" / "performance_regressor_meta.json"


def train_performance_models(
    dataset_csv: Path,
    model_path: Path = DEFAULT_PERF_MODEL_PATH,
    meta_path: Path = DEFAULT_PERF_META_PATH,
    min_rows: int = 30,
) -> dict[str, Any]:
    """Train and compare 3 regressors on labeled academic performance data."""
    if not dataset_csv.exists():
        raise FileNotFoundError(
            f"Training dataset not found at {dataset_csv}. Provide real student academic CSV data."
        )

    df = pd.read_csv(dataset_csv)
    missing = [c for c in FEATURE_COLUMNS + [TARGET_COLUMN] if c not in df.columns]
    if missing:
        raise ValueError(f"Dataset missing required columns: {missing}")

    df = df.dropna(subset=FEATURE_COLUMNS + [TARGET_COLUMN])
    if len(df) < min_rows:
        raise ValueError(f"Insufficient training rows ({len(df)} < {min_rows}). Refusing to train misleading model.")

    X = df[FEATURE_COLUMNS].astype(float)
    y = df[TARGET_COLUMN].astype(float)
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    candidates = {
        "linear_regression": LinearRegression(),
        "random_forest": RandomForestRegressor(n_estimators=100, random_state=42),
        "gradient_boosting": GradientBoostingRegressor(random_state=42),
    }

    evaluations: dict[str, dict[str, float]] = {}
    best_name = ""
    best_rmse = float("inf")
    best_model = None

    for name, model in candidates.items():
        model.fit(X_train, y_train)
        preds = model.predict(X_test)
        mae = float(mean_absolute_error(y_test, preds))
        rmse = float(np.sqrt(mean_squared_error(y_test, preds)))
        r2 = float(r2_score(y_test, preds))
        evaluations[name] = {
            "mae": round(mae, 4),
            "rmse": round(rmse, 4),
            "r2": round(r2, 4),
        }
        if rmse < best_rmse:
            best_rmse = rmse
            best_name = name
            best_model = model

    model_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(best_model, model_path)

    version = datetime.now(timezone.utc).strftime("v%Y%m%d%H%M%S")
    metadata = {
        "version": version,
        "selected_model": best_name,
        "features": FEATURE_COLUMNS,
        "train_rows": len(X_train),
        "test_rows": len(X_test),
        "metrics": evaluations,
        "disclaimer": "Predictions are statistical estimates and are never guaranteed academic outcomes.",
    }
    meta_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return metadata
