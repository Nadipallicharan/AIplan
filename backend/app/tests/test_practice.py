from datetime import date, timedelta
from unittest.mock import AsyncMock, patch

from app.api.v1.practice import local_pair
from app.core.exceptions import ExternalServiceError
from app.schemas.semester import SemesterGenerateRequest
from app.services.planner_service import build_semester_schedule


def test_daily_pair_is_private_cached_and_goal_specific(client, alice_headers,bob_headers):
    day=date.today()
    today={"day":str(day),"goal":"I want TCS Prime placement"}
    url="/api/v1/studio/daily"
    with patch("app.api.v1.practice.structured",AsyncMock(side_effect=lambda *_:{"questions":local_pair(day)})) as ai:
        r=client.post(url,json=today,headers=alice_headers)
        assert r.is_success, r.text
        data=r.json()["data"]
        assert len(data["items"])==2 and data["generated"]
        assert data["goal"] in ai.await_args.args[0]
        assert "cases" not in r.text and "expected_output" not in r.text
        assert client.post(url,json={"day":str(day)},headers=alice_headers).json()["data"]==data
        assert ai.await_count==1
        other=client.post(url,json=today,headers=bob_headers).json()["data"]
        assert data["items"][0]["id"]!=other["items"][0]["id"]
        tomorrow=client.post(url,json={"day":str(day+timedelta(days=1))},headers=alice_headers).json()["data"]
        assert tomorrow["goal"]==data["goal"] and tomorrow["day"]!=data["day"]


def test_coding_fallback_is_labelled(client,alice_headers):
    with patch("app.api.v1.practice.structured",AsyncMock(side_effect=ExternalServiceError("offline"))):
        r=client.post("/api/v1/studio/daily",json={"day":str(date.today())},headers=alice_headers)
        assert r.is_success
        assert not r.json()["data"]["generated"] and len(r.json()["data"]["items"])==2


def test_partner_discussions_require_acceptance(client,alice_headers,bob_headers,admin_headers):
    for name,headers in [("Alice",alice_headers),("Bob",bob_headers)]:
        assert client.post("/api/v1/partners/profile",json={"display_name":name,"subjects":["Math"]},headers=headers).is_success
    client.post("/api/v1/partners/request",json={"target_user_id":"bob","message":"Study together?"},headers=alice_headers)
    row=client.get("/api/v1/studio/connections",headers=bob_headers).json()["data"]["items"][0]
    assert row["incoming"] and "email" not in row["partner"]
    path="/api/v1/studio/connections/"+row["id"]
    assert client.get(path,headers=bob_headers).status_code==403
    assert client.post("/api/v1/partners/accept",json={"match_id":row["id"]},headers=bob_headers).is_success
    assert client.post(path,json={"text":"Study at noon?"},headers=alice_headers).is_success
    assert client.get(path,headers=admin_headers).status_code==403
    entries=client.get(path,headers=bob_headers).json()["data"]["items"]
    assert len(entries)==1 and not entries[0]["mine"] and entries[0]["text"]=="Study at noon?"


def test_strategy_scales_with_capacity():
    first=date(2027,3,1)
    subjects=[{"name":"Physics","units":[{"topics":[{"name":"Optics","estimated_hours":3},{"name":"Motion","estimated_hours":3}]}]}]
    def plan(length):
        config=SemesterGenerateRequest(start_date=first,end_date=first+timedelta(days=length-1),session_length_minutes=30)
        return build_semester_schedule(config,subjects)
    short=plan(1)
    assert short["strategy"]=="essentials"
    assert {r["topic"] for r in short["sessions"]}=={"Optics","Motion"}
    long=plan(20)
    assert long["strategy"]=="mastery"
    assert len({s["scheduled_date"] for s in long["sessions"]})==20
    assert any("Timed exam" in s["topic"] for s in long["sessions"])

def test_tracks_and_private_grading(client,alice_headers,bob_headers):
    url="/api/v1/coding/practice"
    catalog=client.get(url,headers=alice_headers).json()["data"]
    items = catalog["items"]
    assert sum(q["track"]=="placement" for q in items)>=120
    assert sum(q["track"]=="college" and bool(q.get("important")) for q in items)>=12
    assert len({q["title"] for q in items})==len(items)
    assert "hidden_test_cases" not in str(catalog)
    assert {r["track"] for r in catalog["items"]}=={"placement","college"}
    async def runner(language,source_code,stdin):
        return {"status":{"id":3,"description":"Accepted"},"stdout":str(sum(int(c) for c in stdin))}
    with patch("app.services.coding_service.WandboxClient.execute",AsyncMock(side_effect=runner)):
        response=client.post("/api/v1/coding/submit",headers=alice_headers,json={"challenge_id":"lab-c02","provider":"wandbox","language":"python","source_code":"print(sum(map(int,input())))"})
        assert response.json()["data"]["verdict"]=="accepted",response.text
    assert client.get(url,headers=alice_headers).json()["data"]["progress"]["lab-c02"]["best"]==100
    assert client.get(url,headers=bob_headers).json()["data"]["progress"]=={}


def test_track_goals_are_separate(client,alice_headers):
    url="/api/v1/studio/daily"
    with patch("app.api.v1.practice.structured",AsyncMock(side_effect=ExternalServiceError("offline"))):
        for track,goal in [("placement","TCS Prime"),("college","C practical")]:
            data=client.post(url,headers=alice_headers,json={"track":track,"goal":goal,"day":str(date.today())}).json()["data"]
            assert all(q["track"]==track and "hidden_test_cases" not in q for q in data["items"])
        assert client.post(url,headers=alice_headers,json={"day":str(date.today())}).json()["data"]["goal"]=="TCS Prime"

def test_busy_compiler_never_scores_as_wrong(client,alice_headers):
    from unittest.mock import Mock
    busy=Mock()
    busy.json.return_value={"status":"1","program_error":"Error: OCI runtime error: resource temporarily unavailable"}
    with patch("app.services.coding_service.httpx.AsyncClient.post",AsyncMock(return_value=busy)) as send:
        response=client.post("/api/v1/coding/submit",headers=alice_headers,json={"challenge_id":"lab-c02","provider":"wandbox","language":"python","source_code":"print(123)"})
        assert response.status_code==502 and send.await_count==3
        assert response.json()["error"]["code"]=="COMPILER_BUSY"
    assert client.get("/api/v1/coding/practice",headers=alice_headers).json()["data"]["progress"]=={}


def test_sheet_private_fixtures():
    from app.services.problem_bank import BANK
    for key, problem in BANK.items():
        private = problem["hidden_test_cases"]
        public = {case["input"] for case in problem["examples"]}
        assert len(public) == 2 and len(private) >= 4, key
        assert not public.intersection(case["input"] for case in private), key
        assert len({case["expected_output"] for case in private}) > 1, key
    assert BANK["lab-p120"]["examples"][1]["output"] == "3"
    assert BANK["lab-c30"]["examples"][0]["output"] == "39"
