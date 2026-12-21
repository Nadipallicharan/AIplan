"""Tests for Firebase authentication, authorization, ownership checks, and PDF upload validation."""

from app.tests.conftest import make_pdf_bytes


def test_public_health_endpoints(client):
    res = client.get("/")
    assert res.status_code == 200
    body = res.json()
    assert body["success"] is True
    assert body["error"] is None

    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["data"]["status"] == "healthy"


def test_protected_endpoint_requires_auth(client):
    res = client.get("/api/v1/notes")
    assert res.status_code == 401
    assert res.json()["success"] is False
    assert res.json()["error"]["code"] == "AUTHENTICATION_ERROR"


def test_invalid_token_rejected(client):
    res = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer bad-token"})
    assert res.status_code == 401


def test_valid_token_returns_user(client, alice_headers):
    res = client.get("/api/v1/auth/me", headers=alice_headers)
    assert res.status_code == 200
    assert res.json()["data"]["uid"] == "alice"


def test_ownership_enforcement_prevents_cross_user_access(client, alice_headers, bob_headers):
    pdf = make_pdf_bytes(["Unit 1: Relational Database Management Systems and Normalization."])
    upload = client.post(
        "/api/v1/notes/upload",
        headers=alice_headers,
        files={"file": ("dbms.pdf", pdf, "application/pdf")},
        data={"subject": "DBMS", "title": "DBMS Ch1"},
    )
    assert upload.status_code == 201
    note_id = upload.json()["data"]["id"]

    # Bob must NOT be able to read or delete Alice's note
    bob_get = client.get(f"/api/v1/notes/{note_id}", headers=bob_headers)
    assert bob_get.status_code == 403
    bob_del = client.delete(f"/api/v1/notes/{note_id}", headers=bob_headers)
    assert bob_del.status_code == 403


def test_pdf_upload_validation_rejects_malicious_and_invalid_files(client, alice_headers):
    # Wrong extension
    res_ext = client.post(
        "/api/v1/syllabus/upload",
        headers=alice_headers,
        files={"file": ("script.exe", b"MZ\x90\x00", "application/octet-stream")},
    )
    assert res_ext.status_code == 422

    # Fake PDF without magic bytes
    res_magic = client.post(
        "/api/v1/syllabus/upload",
        headers=alice_headers,
        files={"file": ("fake.pdf", b"not actually a pdf", "application/pdf")},
    )
    assert res_magic.status_code == 422

    # Empty file
    res_empty = client.post(
        "/api/v1/syllabus/upload",
        headers=alice_headers,
        files={"file": ("empty.pdf", b"", "application/pdf")},
    )
    assert res_empty.status_code == 422


def test_role_guard_blocks_student_from_feedback_endpoint(client, alice_headers):
    res = client.post(
        "/api/v1/guardrails/feedback",
        headers=alice_headers,
        json={"text": "Explain Fourier transforms", "label": "EDUCATIONAL"},
    )
    assert res.status_code == 403
