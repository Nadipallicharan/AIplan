"""Tests for chunking, user-isolated FAISS retrieval, intent ML pipeline, and recommendations."""

from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from app.core.exceptions import ConfigurationError
from app.ml.evaluate_intent_classifier import evaluate_intent_classifier
from app.ml.predictions import PerformancePredictor
from app.ml.recommendations import estimate_topic_mastery, generate_study_recommendations
from app.ml.train_intent_classifier import train_intent_classifier
from app.ml.train_model import train_performance_models
from app.rag.document_loader import ExtractedPage
from app.rag.text_chunker import chunk_pages
from app.rag.vector_store import UserScopedFAISSStore


def test_chunk_pages_preserves_page_metadata():
    pages = [ExtractedPage(page_number=2, text="Sentence one. " * 100)]
    chunks = chunk_pages(pages, document_id="doc1", owner_id="alice", chunk_size=200, chunk_overlap=40)
    assert len(chunks) > 2
    assert all(c.page_number == 2 and c.owner_id == "alice" for c in chunks)


def test_faiss_store_prevents_cross_user_retrieval(tmp_path: Path):
    store = UserScopedFAISSStore(base_dir=str(tmp_path / "faiss"))
    alice_chunks = chunk_pages([ExtractedPage(1, "Alice secret DBMS notes on B-Trees")], "doc-a", "alice")
    bob_chunks = chunk_pages([ExtractedPage(1, "Bob physics notes on thermodynamics")], "doc-b", "bob")

    vec_a = np.array([[1.0, 0.0, 0.0, 0.0]], dtype="float32")
    vec_b = np.array([[0.0, 1.0, 0.0, 0.0]], dtype="float32")
    store.upsert_document("alice", "doc-a", alice_chunks, vec_a)
    store.upsert_document("bob", "doc-b", bob_chunks, vec_b)

    # Bob querying Alice's exact vector MUST NOT receive Alice's document
    hits_for_bob = store.search("bob", vec_a, top_k=5)
    assert all(h["owner_id"] == "bob" for h in hits_for_bob)
    assert all(h["document_id"] != "doc-a" for h in hits_for_bob)

    # Delete Alice's document
    removed = store.delete_document("alice", "doc-a")
    assert removed == len(alice_chunks)
    assert store.search("alice", vec_a, top_k=5) == []


def test_intent_classifier_train_and_evaluate(tmp_path: Path):
    model_path = tmp_path / "intent.joblib"
    meta_path = tmp_path / "intent_meta.json"
    info = train_intent_classifier(model_path=model_path, meta_path=meta_path)
    assert info["train_samples"] >= 50
    assert model_path.exists()

    metrics = evaluate_intent_classifier(model_path=model_path)
    assert metrics["test_samples"] >= 20
    assert 0.0 <= metrics["accuracy"] <= 1.0
    assert len(metrics["confusion_matrix"]) == 5


def test_performance_model_training_and_untrained_error(tmp_path: Path):
    # Untrained predictor refuses to fabricate predictions
    predictor = PerformancePredictor(model_path=str(tmp_path / "missing.joblib"))
    with pytest.raises(ConfigurationError):
        predictor.predict(
            {
                "study_hours_per_week": 10,
                "attendance_rate": 85,
                "avg_quiz_score": 78,
                "topic_completion_rate": 70,
            }
        )

    # Train on synthetic fixture CSV and verify MAE/RMSE/R2 comparison
    rng = np.random.default_rng(42)
    n = 60
    study_hours = rng.uniform(2, 20, n)
    attendance = rng.uniform(50, 100, n)
    quiz = rng.uniform(40, 98, n)
    completion = rng.uniform(30, 100, n)
    revisions = rng.integers(0, 10, n)
    prev = rng.uniform(40, 95, n)
    final = np.clip(0.25 * quiz + 0.25 * prev + 0.2 * completion + 0.15 * attendance + 0.5 * study_hours + rng.normal(0, 2, n), 0, 100)

    csv_path = tmp_path / "perf.csv"
    pd.DataFrame(
        {
            "study_hours_per_week": study_hours,
            "attendance_rate": attendance,
            "avg_quiz_score": quiz,
            "topic_completion_rate": completion,
            "revision_sessions_completed": revisions,
            "previous_exam_score": prev,
            "final_score": final,
        }
    ).to_csv(csv_path, index=False)

    model_path = tmp_path / "perf.joblib"
    meta_path = tmp_path / "perf_meta.json"
    meta = train_performance_models(csv_path, model_path=model_path, meta_path=meta_path)
    assert set(meta["metrics"].keys()) == {"linear_regression", "random_forest", "gradient_boosting"}

    trained_predictor = PerformancePredictor(model_path=str(model_path))
    pred = trained_predictor.predict(
        {
            "study_hours_per_week": 12,
            "attendance_rate": 90,
            "avg_quiz_score": 82,
            "topic_completion_rate": 80,
            "revision_sessions_completed": 5,
            "previous_exam_score": 79,
        }
    )
    assert 0.0 <= pred["predicted_score"] <= 100.0


def test_topic_mastery_and_recommendations():
    score = estimate_topic_mastery(assessment_score=80, completion_ratio=0.7, revision_count=2, consistency_ratio=0.9)
    assert 0.0 <= score <= 100.0
    recs = generate_study_recommendations(
        [
            {"name": "Recursion", "subject": "DSA", "mastery_score": 30, "difficulty": 5, "status": "pending"},
            {"name": "Arrays", "subject": "DSA", "mastery_score": 90, "difficulty": 1, "status": "completed"},
        ],
        study_consistency=0.4,
    )
    assert recs["priority_topics"][0]["topic"] == "Recursion"
