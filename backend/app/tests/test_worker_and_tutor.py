"""Tests for persistent background jobs and AI Tutor / RAG chat flow."""

from unittest.mock import AsyncMock, patch

import pytest

from app.workers.job_queue import PersistentJobQueue


@pytest.mark.asyncio
async def test_persistent_job_queue_lifecycle(fake_supabase):
    queue = PersistentJobQueue(db=fake_supabase)

    async def sample_handler(job):
        return {"echo": job["payload"]["value"]}

    queue.register("echo_task", sample_handler)
    job = queue.enqueue(owner_id="alice", job_type="echo_task", payload={"value": 42})
    assert job["status"] == "pending"

    processed = await queue.run_pending_once()
    assert processed == 1

    updated = queue.get_job("alice", job["id"])
    assert updated["status"] == "completed"
    assert updated["result"] == {"echo": 42}


def test_tutor_chat_blocks_unrelated_and_allows_educational(client, alice_headers):
    # Unrelated question blocked without even invoking Groq
    blocked = client.post(
        "/api/v1/tutor/chat",
        headers=alice_headers,
        json={"message": "What is the best Netflix movie to watch tonight?", "use_rag": False},
    )
    assert blocked.status_code == 200
    assert blocked.json()["data"]["allowed"] is False
    assert blocked.json()["data"]["category"] == "NON_EDUCATIONAL"

    # Educational question passes guardrails and calls Groq
    with patch(
        "app.ai.groq_client.GroqClient.generate_tutor_response",
        new=AsyncMock(return_value="Binary search divides the sorted array in half each step: O(log n)."),
    ):
        allowed = client.post(
            "/api/v1/tutor/chat",
            headers=alice_headers,
            json={"message": "Explain binary search time complexity step by step.", "use_rag": False},
        )
    assert allowed.status_code == 200
    data = allowed.json()["data"]
    assert data["allowed"] is True
    assert data["category"] == "EDUCATIONAL"
    assert "O(log n)" in data["answer"]
