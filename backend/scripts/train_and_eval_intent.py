"""Convenience script to validate, train, and evaluate the local intent classifier."""

import json
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.ml.evaluate_intent_classifier import evaluate_intent_classifier
from app.ml.train_intent_classifier import train_intent_classifier


def main() -> None:
    print("=== Training Intent Classifier ===")
    train_info = train_intent_classifier()
    print(json.dumps(train_info, indent=2))

    print("\n=== Evaluating on Separate Test Dataset ===")
    eval_metrics = evaluate_intent_classifier()
    print(json.dumps(eval_metrics, indent=2))


if __name__ == "__main__":
    main()
