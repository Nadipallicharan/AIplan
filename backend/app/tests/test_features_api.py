"""End-to-end API tests across rooms, partners, concept maps, coding, resources, portfolio, papers, and reports (mocking Groq)."""

from unittest.mock import AsyncMock, patch

from app.services.question_paper_service import cluster_similar_questions
from app.tests.conftest import make_pdf_bytes


def test_study_room_lifecycle_and_access_control(client, alice_headers, bob_headers):
    create = client.post(
        "/api/v1/rooms",
        headers=alice_headers,
        json={"name": "DSA Study Group", "description": "Weekly practice", "subject": "DSA", "max_members": 10},
    )
    assert create.status_code == 201
    room = create.json()["data"]
    room_id = room["id"]
    invite_code = room["invite_code"]

    # Bob cannot access before joining
    assert client.get(f"/api/v1/rooms/{room_id}", headers=bob_headers).status_code == 403

    # Bob joins with invite code
    join = client.post("/api/v1/rooms/join", headers=bob_headers, json={"invite_code": invite_code})
    assert join.status_code == 200
    assert join.json()["data"]["already_member"] is False

    # Bob adds a goal and checks progress
    goal = client.post(
        f"/api/v1/rooms/{room_id}/goals",
        headers=bob_headers,
        json={"title": "Solve 5 tree problems"},
    )
    assert goal.status_code == 201
    prog = client.get(f"/api/v1/rooms/{room_id}/progress", headers=alice_headers)
    assert prog.status_code == 200
    assert prog.json()["data"]["total_goals"] == 1
    assert prog.json()["data"]["member_count"] == 2


def test_study_partner_matching_and_accept_flow(client, alice_headers, bob_headers):
    client.post(
        "/api/v1/partners/profile",
        headers=alice_headers,
        json={
            "display_name": "Alice",
            "subjects": ["DBMS", "OS", "DSA"],
            "academic_goals": ["gate", "semester-top"],
            "available_time_slots": ["evening", "weekend"],
            "preferred_language": "English",
            "learning_style": "practice",
            "strengths": ["SQL"],
            "weaknesses": ["Deadlocks"],
        },
    )
    client.post(
        "/api/v1/partners/profile",
        headers=bob_headers,
        json={
            "display_name": "Bob",
            "subjects": ["DBMS", "OS"],
            "academic_goals": ["gate"],
            "available_time_slots": ["evening"],
            "preferred_language": "English",
            "learning_style": "practice",
            "strengths": ["Deadlocks"],
            "weaknesses": ["SQL"],
        },
    )

    recs = client.get("/api/v1/partners/recommendations", headers=alice_headers)
    assert recs.status_code == 200
    items = recs.json()["data"]["items"]
    assert len(items) == 1
    assert items[0]["match_score"] > 50
    # Contact email hidden before acceptance
    assert "email" not in items[0]["partner"]

    req = client.post("/api/v1/partners/request", headers=alice_headers, json={"target_user_id": "bob"})
    assert req.status_code == 201
    match_id = req.json()["data"]["id"]

    # Requester cannot accept their own request
    assert client.post("/api/v1/partners/accept", headers=alice_headers, json={"match_id": match_id}).status_code == 403

    accept = client.post("/api/v1/partners/accept", headers=bob_headers, json={"match_id": match_id})
    assert accept.status_code == 200
    assert accept.json()["data"]["match"]["status"] == "accepted"
    assert accept.json()["data"]["partner"]["email"] == "alice@uni.edu"


def test_concept_map_generation_mocked_groq(client, alice_headers):
    mock_map = {
        "nodes": [
            {"id": "1", "label": "DBMS", "type": "subject"},
            {"id": "2", "label": "Normalization", "type": "topic"},
        ],
        "edges": [{"source": "1", "target": "2", "label": "contains"}],
    }
    with patch("app.ai.groq_client.GroqClient.generate_concept_map", new=AsyncMock(return_value=mock_map)):
        res = client.post(
            "/api/v1/concept-maps/generate",
            headers=alice_headers,
            json={"subject": "DBMS", "topics": ["Normalization"]},
        )
    assert res.status_code == 201
    data = res.json()["data"]
    assert len(data["nodes"]) == 2
    assert "position" in data["nodes"][0]
    assert data["edges"][0]["source"] == "1"


def test_notes_generation_and_pdf_export_mocked_groq(client, alice_headers):
    mock_notes = {
        "summary": "Overview of ACID properties in DBMS transactions.",
        "structured_notes": [{"heading": "ACID", "bullet_points": ["Atomicity", "Consistency"], "explanation": "Transaction guarantees."}],
        "concise_notes": ["ACID ensures reliable transactions."],
        "definitions": [{"term": "Atomicity", "definition": "All or nothing execution."}],
        "formulas": [],
        "key_points": ["Isolation prevents dirty reads."],
        "revision_sheet": ["Remember A-C-I-D."],
    }
    with patch("app.ai.groq_client.GroqClient.generate_notes", new=AsyncMock(return_value=mock_notes)):
        res = client.post(
            "/api/v1/notes/generate",
            headers=alice_headers,
            json={"title": "DBMS Transactions", "subject": "DBMS", "source_text": "ACID properties ensure reliability."},
        )
    assert res.status_code == 201
    note_id = res.json()["data"]["id"]

    pdf_res = client.get(f"/api/v1/notes/{note_id}/export", headers=alice_headers)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content.startswith(b"%PDF-")


def test_resource_finder_strips_fabricated_llm_urls(client, alice_headers):
    mock_res = {
        "resources": [
            {
                "title": "DBMS Normalization Guide",
                "resource_type": "article",
                "difficulty": "intermediate",
                "description": "Study guide",
                "search_query": "DBMS normalization 3NF tutorial",
                "url": "https://fake-hallucinated-url.example/course",
            }
        ],
        "study_tips": ["Practice functional dependency diagrams."],
    }
    with patch("app.ai.groq_client.GroqClient.recommend_learning_resources", new=AsyncMock(return_value=mock_res)):
        res = client.post(
            "/api/v1/resources/recommend",
            headers=alice_headers,
            json={"subject": "DBMS", "topic": "Normalization"},
        )
    assert res.status_code == 200
    guides = res.json()["data"]["recommended_study_guides"]
    assert guides[0]["url"] is None


def test_coding_challenge_hides_hidden_tests(client, alice_headers):
    mock_challenge = {
        "title": "Two Sum",
        "description": "Find two indices summing to target.",
        "input_format": "Array and target",
        "output_format": "Two indices",
        "constraints": ["2 <= n <= 10^4"],
        "starter_code": "def solve():\n    pass",
        "examples": [{"input": "2 7 11 15\n9", "output": "0 1", "explanation": "2+7=9"}],
        "hidden_test_cases": [{"input": "3 2 4\n6", "expected_output": "1 2"}],
        "hints": ["Use a hash map."],
    }
    with patch("app.ai.groq_client.GroqClient.generate_coding_challenge", new=AsyncMock(return_value=mock_challenge)):
        res = client.post(
            "/api/v1/coding/generate",
            headers=alice_headers,
            json={"topic": "Hash Maps", "language": "python", "difficulty": "beginner"},
        )
    assert res.status_code == 201
    assert "hidden_test_cases" not in res.json()["data"]


def test_question_paper_similarity_clustering_and_analysis(client, alice_headers):
    groups = cluster_similar_questions(
        [
            {"text": "Explain normalization in database management systems up to 3NF."},
            {"text": "Explain database normalization up to third normal form 3NF with example."},
            {"text": "Describe CPU scheduling algorithms in operating systems."},
        ],
        threshold=0.35,
    )
    assert len(groups) == 1
    assert len(groups[0]) == 2

    pdf = make_pdf_bytes(["Q1. Explain normalization in DBMS.\nQ2. Define ACID properties."])
    upload = client.post(
        "/api/v1/question-papers/upload",
        headers=alice_headers,
        files={"file": ("dbms_2025.pdf", pdf, "application/pdf")},
        data={"subject": "DBMS", "exam_year": "2025"},
    )
    assert upload.status_code == 201
    paper_id = upload.json()["data"]["id"]

    mock_analysis = {
        "subject": "DBMS",
        "questions": [
            {"number": "1", "text": "Explain normalization in DBMS.", "unit": "Unit 1", "topic": "Normalization", "concept": "3NF", "difficulty": "medium"},
            {"number": "2", "text": "Define ACID properties.", "unit": "Unit 2", "topic": "Transactions", "concept": "ACID", "difficulty": "easy"},
        ],
    }
    with patch("app.ai.groq_client.GroqClient.analyze_question_paper", new=AsyncMock(return_value=mock_analysis)):
        res = client.post("/api/v1/question-papers/analyze", headers=alice_headers, json={"paper_id": paper_id})
    assert res.status_code == 200
    assert res.json()["data"]["total_questions"] == 2
    assert "guaranteed" in res.json()["data"]["disclaimer"].lower()


def test_portfolio_and_academic_report_pdf_downloads(client, alice_headers):
    proj = client.post(
        "/api/v1/portfolio/projects",
        headers=alice_headers,
        json={"title": "StudyMind Client", "description": "Built a React Native academic planner app", "technologies": ["React Native"]},
    )
    assert proj.status_code == 201

    pdf_port = client.get("/api/v1/portfolio/export", headers=alice_headers)
    assert pdf_port.status_code == 200
    assert pdf_port.content.startswith(b"%PDF-")

    rep = client.post("/api/v1/reports/generate", headers=alice_headers, json={"period": "weekly"})
    assert rep.status_code == 201
    rep_id = rep.json()["data"]["id"]

    rep_pdf = client.get(f"/api/v1/reports/{rep_id}/download", headers=alice_headers)
    assert rep_pdf.status_code == 200
    assert rep_pdf.content.startswith(b"%PDF-")
