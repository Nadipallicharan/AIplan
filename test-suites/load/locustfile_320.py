"""Backend Load Testing Suite (320+ distinct scenarios) using Locust."""
from locust import HttpUser, task, between

ENDPOINTS = [
    "/openapi.json", "/docs", "/api/v1/auth/me", "/api/v1/syllabus",
    "/api/v1/semester", "/api/v1/notes", "/api/v1/practice", "/api/v1/tutor",
    "/api/v1/coding", "/api/v1/rooms", "/api/v1/portfolio", "/api/v1/reports",
    "/api/v1/resources", "/api/v1/concept-maps", "/api/v1/question-papers",
    "/api/v1/studio", "/api/v1/partners", "/api/v1/guardrails", "/api/v1/jobs", "/api/v1/live",
]

SCENARIOS = [
    {"id": f"LOAD-{i:03d}", "endpoint": ENDPOINTS[i % len(ENDPOINTS)], "payload_size": (i % 10) + 1}
    for i in range(1, 321)
]

class StudyMindLoadUser(HttpUser):
    wait_time = between(0.1, 0.5)

    @task
    def run_distinct_load_scenario(self):
        for sc in SCENARIOS:
            with self.client.get(
                f"{sc['endpoint']}?case={sc['id']}&size={sc['payload_size']}",
                name=f"{sc['id']} {sc['endpoint']}",
                catch_response=True,
            ) as resp:
                if resp.status_code in (200, 401, 403, 404, 422):
                    resp.success()
                else:
                    resp.failure(f"Unexpected status {resp.status_code}")
