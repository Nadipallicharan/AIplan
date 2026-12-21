"""Train the lightweight TF-IDF + Logistic Regression intent classifier."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

from app.core.config import BACKEND_ROOT
from app.ml.prepare_intent_data import DEFAULT_TRAIN_CSV, load_intent_csv

DEFAULT_MODEL_PATH = BACKEND_ROOT / "models" / "intent_classifier.joblib"
DEFAULT_META_PATH = BACKEND_ROOT / "models" / "intent_classifier_meta.json"


def train_intent_classifier(
    train_csv: Path = DEFAULT_TRAIN_CSV,
    model_path: Path = DEFAULT_MODEL_PATH,
    meta_path: Path = DEFAULT_META_PATH,
) -> dict:
    rows = load_intent_csv(train_csv)
    if len(rows) < 20:
        raise ValueError("At least 20 labeled rows are required to train the intent classifier")

    texts = [r[0] for r in rows]
    labels = [r[1] for r in rows]

    pipeline = Pipeline(
        [
            (
                "tfidf",
                TfidfVectorizer(
                    ngram_range=(1, 2),
                    min_df=1,
                    sublinear_tf=True,
                    lowercase=True,
                ),
            ),
            (
                "clf",
                LogisticRegression(
                    max_iter=1000,
                    class_weight="balanced",
                    random_state=42,
                ),
            ),
        ]
    )
    pipeline.fit(texts, labels)

    model_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(pipeline, model_path)

    class_counts: dict[str, int] = {}
    for lbl in labels:
        class_counts[lbl] = class_counts.get(lbl, 0) + 1

    metadata = {
        "model_type": "TfidfVectorizer + LogisticRegression",
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "train_samples": len(rows),
        "class_distribution": class_counts,
        "train_csv": str(train_csv),
        "model_path": str(model_path),
        "note": "Initial starter dataset; evaluate on representative production data before relying on ML decisions alone.",
    }
    meta_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return metadata


if __name__ == "__main__":
    info = train_intent_classifier()
    print(json.dumps(info, indent=2))
