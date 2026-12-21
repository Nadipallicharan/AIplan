"""Dataset preparation and feedback ingestion utilities for intent classification."""

from __future__ import annotations

import csv
from pathlib import Path

from app.core.config import BACKEND_ROOT

VALID_LABELS = {"educational", "non_educational", "ambiguous", "unsafe", "prompt_injection"}
DEFAULT_TRAIN_CSV = BACKEND_ROOT / "data" / "intent_training.csv"
DEFAULT_TEST_CSV = BACKEND_ROOT / "data" / "intent_test.csv"


def load_intent_csv(path: Path) -> list[tuple[str, str]]:
    """Load and validate (text, label) rows from an intent CSV dataset."""
    if not path.exists():
        raise FileNotFoundError(f"Dataset file not found: {path}")

    rows: list[tuple[str, str]] = []
    seen: set[str] = set()
    with path.open("r", encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames or "text" not in reader.fieldnames or "label" not in reader.fieldnames:
            raise ValueError("CSV must contain 'text' and 'label' columns")
        for line_num, row in enumerate(reader, start=2):
            text = (row.get("text") or "").strip()
            label = (row.get("label") or "").strip().lower()
            if not text:
                continue
            if label not in VALID_LABELS:
                raise ValueError(f"Invalid label '{label}' at line {line_num}. Expected one of {sorted(VALID_LABELS)}")
            key = text.lower()
            if key in seen:
                continue
            seen.add(key)
            rows.append((text, label))
    return rows


def append_reviewed_example(text: str, label: str, target_csv: Path = DEFAULT_TRAIN_CSV) -> None:
    """Append a reviewed labeled training example if not already present."""
    clean_text = text.strip()
    clean_label = label.strip().lower()
    if clean_label not in VALID_LABELS:
        raise ValueError(f"Invalid label '{label}'. Must be one of {sorted(VALID_LABELS)}")
    if not clean_text:
        raise ValueError("Example text cannot be empty")

    existing = load_intent_csv(target_csv) if target_csv.exists() else []
    if any(t.lower() == clean_text.lower() for t, _ in existing):
        return

    file_exists = target_csv.exists()
    target_csv.parent.mkdir(parents=True, exist_ok=True)
    with target_csv.open("a", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle)
        if not file_exists:
            writer.writerow(["text", "label"])
        writer.writerow([clean_text, clean_label])


if __name__ == "__main__":
    train_rows = load_intent_csv(DEFAULT_TRAIN_CSV)
    test_rows = load_intent_csv(DEFAULT_TEST_CSV)
    print(f"Validated {len(train_rows)} training rows and {len(test_rows)} test rows.")
