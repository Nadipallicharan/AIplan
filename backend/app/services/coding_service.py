"""AI Coding Practice Lab using isolated Judge0 execution (never executes code in-process)."""

from __future__ import annotations

from typing import Any, Optional
import re
import asyncio

import httpx

from app.ai.groq_client import GroqClient, get_groq_client
from app.core.config import Settings, get_settings
from app.core.exceptions import ConfigurationError, ExternalServiceError
from app.database.supabase_client import SupabaseManager
from app.database.repositories.collections import CodingChallengeRepository, CodingSubmissionRepository
from app.guardrails.rule_engine import GuardrailEngine, get_guardrail_engine

# Standard Judge0 CE language IDs
JUDGE0_LANGUAGE_IDS: dict[str, int] = {
    "python": 71,  # Python 3
    "java": 62,    # Java (OpenJDK)
    "c": 50,       # C (GCC)
    "cpp": 54,     # C++ (GCC)
}


class Judge0Client:
    """HTTP client for executing untrusted student code in an isolated Judge0 sandbox."""

    def __init__(self, settings: Optional[Settings] = None) -> None:
        self._settings = settings or get_settings()

    @property
    def is_configured(self) -> bool:
        return bool(self._settings.judge0_base_url.strip())

    async def execute(
        self,
        language: str,
        source_code: str,
        stdin: str = "",
        cpu_time_limit: float = 2.0,
        memory_limit_kb: int = 128000,
        additional_files: Optional[str] = None,
    ) -> dict[str, Any]:
        if not self.is_configured:
            raise ConfigurationError(
                "Code execution provider (Judge0) is not configured",
                details="Set JUDGE0_BASE_URL (and optionally JUDGE0_API_KEY / JUDGE0_API_HOST).",
            )
        lang_id = JUDGE0_LANGUAGE_IDS.get(language.lower())
        if lang_id is None:
            raise ExternalServiceError(f"Unsupported language '{language}'")

        headers = {"Content-Type": "application/json"}
        if self._settings.judge0_api_key.strip():
            headers["X-RapidAPI-Key"] = self._settings.judge0_api_key.strip()
        if self._settings.judge0_api_host.strip():
            headers["X-RapidAPI-Host"] = self._settings.judge0_api_host.strip()

        url = f"{self._settings.judge0_base_url.rstrip('/')}/submissions?base64_encoded=false&wait=true"
        payload = {
            "language_id": lang_id,
            "source_code": source_code,
            "stdin": stdin,
            "cpu_time_limit": cpu_time_limit,
            "memory_limit": memory_limit_kb,
        }
        if additional_files:
            payload['additional_files'] = additional_files
        try:
            async with httpx.AsyncClient(timeout=float(self._settings.judge0_timeout)) as client:
                response = await client.post(url, json=payload, headers=headers)
                response.raise_for_status()
                return response.json()
        except httpx.TimeoutException as exc:
            raise ExternalServiceError("Code execution provider timed out") from exc
        except httpx.HTTPError as exc:
            raise ExternalServiceError("Code execution request failed", details=str(exc)) from exc


class WandboxClient:
    """User-selected remote runner. No provider credentials or account details are sent."""
    versions = {"python":"cpython-3.12.16", "c":"gcc-13.2.0-c",
                "cpp":"gcc-13.2.0", "java":"openjdk-jdk-21+35"}

    async def execute(self, language, source_code, stdin="", files=None):
        # The provider names the initial source prog.java. Preserve Main and its references.
        if language=="java":
            source_code=re.sub(r"(?m)^(\s*)public\s+class\s+Main\b",r"\1class Main",source_code,count=1)
        body={"compiler": self.versions[language], "code": source_code, "stdin": stdin,
              "save": False, "codes": files or []}
        try:
            async with httpx.AsyncClient(timeout=25) as client:
                for attempt in range(3):
                    response=await client.post("https://wandbox.org/api/compile.json",json=body)
                    response.raise_for_status()
                    result=response.json()
                    if not isinstance(result,dict) or not any(
                        "OCI runtime error" in str(result.get(field,""))
                        for field in ("program_error","compiler_error","program_message")
                    ):
                        break
                    if attempt<2:
                        await asyncio.sleep(.4*(attempt+1))
                else:
                    raise ExternalServiceError("Compiler capacity unavailable",code="COMPILER_BUSY")
                if not isinstance(result,dict) or ("status" not in result and not result.get("signal")):
                    raise ValueError("No status")
        except (ValueError,httpx.HTTPError) as exc:
            raise ExternalServiceError("Wandbox unavailable. Try another compiler.") from exc
        success=str(result.get("status"))=="0" and not result.get("signal")
        return {"stdout":(result.get("program_output") or "")[:50000],
                "stderr":(result.get("program_error") or result.get("signal") or "")[:10000],
                "compile_output":(result.get("compiler_error") or "")[:10000],
                "status":{"description":"Accepted" if success else "Execution failed","id":3 if success else 11}}


class CodingService:
    def __init__(
        self,
        db: Optional[SupabaseManager] = None,
        groq: Optional[GroqClient] = None,
        guardrails: Optional[GuardrailEngine] = None,
        executor: Optional[Judge0Client | WandboxClient] = None,
    ) -> None:
        self.challenges = CodingChallengeRepository(db)
        self.submissions = CodingSubmissionRepository(db)
        self.groq = groq or get_groq_client()
        self.guardrails = guardrails or get_guardrail_engine(self.groq)
        self.executor = executor or Judge0Client()

    async def generate_challenge(
        self,
        owner_id: str,
        topic: str,
        language: str,
        difficulty: str,
    ) -> dict[str, Any]:
        self.guardrails.enforce(
            f"Generate a {difficulty} {language} coding practice problem on {topic}",
            user_id=owner_id,
            module="coding",
        )
        raw = await self.groq.generate_coding_challenge(topic=topic, language=language, difficulty=difficulty)
        record = self.challenges.create(
            {
                "owner_id": owner_id,
                "topic": topic,
                "language": language,
                "difficulty": difficulty,
                "title": raw.get("title", f"{topic} Challenge"),
                "description": raw.get("description", ""),
                "input_format": raw.get("input_format", ""),
                "output_format": raw.get("output_format", ""),
                "constraints": raw.get("constraints", []),
                "starter_code": raw.get("starter_code", ""),
                "examples": raw.get("examples", []),
                "hidden_test_cases": raw.get("hidden_test_cases", []),
                "hints": raw.get("hints", []),
            }
        )
        # Never expose hidden test cases to the student client
        return {k: v for k, v in record.items() if k != "hidden_test_cases"}

    async def submit_code(
        self,
        owner_id: str,
        challenge_id: str,
        language: str,
        source_code: str,
    ) -> dict[str, Any]:
        from app.services.problem_bank import BANK
        challenge = BANK.get(challenge_id) or self.challenges.get_owned_or_404(challenge_id, owner_id)
        test_cases = challenge.get("hidden_test_cases") or [
            {"input": ex.get("input", ""), "expected_output": ex.get("output", "")}
            for ex in challenge.get("examples", [])
        ]

        results: list[dict[str, Any]] = []
        passed_count = 0
        for idx, tc in enumerate(test_cases[:10], start=1):
            exec_res = await self.executor.execute(
                language=language,
                source_code=source_code,
                stdin=str(tc.get("input", "")),
            )
            stdout = (exec_res.get("stdout") or "").strip()
            stderr = (exec_res.get("stderr") or exec_res.get("compile_output") or "").strip()
            expected = str(tc.get("expected_output", "")).strip()
            status_desc = (exec_res.get("status") or {}).get("description", "Unknown")
            passed = stdout == expected and not stderr and (exec_res.get("status") or {}).get("id",3)==3
            if passed:
                passed_count += 1
            results.append(
                {
                    "test_case": idx,
                    "passed": passed,
                    "status": status_desc,
                    "time": exec_res.get("time"),
                    "memory": exec_res.get("memory"),
                    "stderr": stderr[:500] if stderr else None,
                }
            )

        total = len(results)
        score = round((passed_count / total) * 100, 1) if total > 0 else 0.0
        submission = self.submissions.create(
            {
                "owner_id": owner_id,
                "challenge_id": challenge_id,
                "challenge_title": challenge.get("title"),
                "language": language,
                "passed_count": passed_count,
                "total_tests": total,
                "score": score,
                "verdict": "accepted" if total > 0 and passed_count == total else "needs_work",
                "results": results,
            }
        )
        return submission

    def get_history(self, owner_id: str, limit: int = 20, cursor: Optional[str] = None) -> tuple[list[dict[str, Any]], Optional[str]]:
        return self.submissions.list_by_owner(owner_id, limit=limit, cursor=cursor)

    async def explain_code(
        self,
        owner_id: str,
        language: str,
        source_code: str,
        compiler_output: Optional[str] = None,
        question: Optional[str] = None,
    ) -> dict[str, Any]:
        check_text = f"Explain {language} programming code: {question or 'complexity and error debugging'}"
        self.guardrails.enforce(check_text, user_id=owner_id, module="coding")
        return await self.groq.explain_code(
            language=language,
            code=source_code,
            compiler_output=compiler_output,
            question=question,
        )


