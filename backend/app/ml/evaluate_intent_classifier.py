"""Evaluate the trained intent classifier on the separate held-out test dataset."""

from __future__ import annotations

import json
from pathlib import Path

import joblib
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)

from app.ml.prepare_intent_data import DEFAULT_TEST_CSV, VALID_LABELS, load_intent_csv
from app.ml.train_intent_classifier import DEFAULT_MODEL_PATH


def evaluate_intent_classifier(
    model_path: Path = DEFAULT_MODEL_PATH,
    test_csv: Path = DEFAULT_TEST_CSV,
) -> dict:
    if not model_path.exists():
        raise FileNotFoundError(
            f"Trained model not found at {model_path}. Run train_intent_classifier.py first."
        )

    pipeline = joblib.load(model_path)
    rows = load_intent_csv(test_csv)
    texts = [r[0] for r in rows]
    y_true = [r[1] for r in rows]
    y_pred = list(pipeline.predict(texts))

    labels_ordered = sorted(VALID_LABELS)
    metrics = {
        "test_samples": len(rows),
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision_macro": round(float(precision_score(y_true, y_pred, average="macro", zero_division=0)), 4),
        "recall_macro": round(float(recall_score(y_true, y_pred, average="macro", zero_division=0)), 4),
        "f1_macro": round(float(f1_score(y_true, y_pred, average="macro", zero_division=0)), 4),
        "labels": labels_ordered,
        "confusion_matrix": confusion_matrix(y_true, y_pred, labels=labels_ordered).tolist(),
        "note": "Evaluated on separate held-out starter test CSV. Expand datasets with real reviewed examples for production accuracy.",
    }
    return metrics


if __name__ == "__main__":
    results = evaluate_intent_classifier()
    print(json.dumps(results, indent=2))
