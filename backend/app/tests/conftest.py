"""Shared pytest fixtures providing fake Firebase Auth, fake Supabase Postgres/Storage, and TestClient."""

from __future__ import annotations

import copy
from typing import Any, Optional

import pymupdf as fitz
import pytest
from fastapi.testclient import TestClient

from app.core.exceptions import AuthenticationError
from app.database.firebase import get_firebase_manager
from app.database.supabase_client import get_supabase_manager
from app.main import create_app


class FakeExecuteResult:
    def __init__(self, data: list[dict[str, Any]]) -> None:
        self.data = data


def _extract_value(row: dict[str, Any], col: str) -> Any:
    if col.startswith("data->>"):
        key = col.split("data->>", 1)[1]
        val = (row.get("data") or {}).get(key)
        if isinstance(val, bool):
            return "true" if val else "false"
        return str(val) if val is not None else None
    return row.get(col)


class FakeTableQuery:
    def __init__(self, rows_store: dict[str, dict[str, Any]]) -> None:
        self._store = rows_store
        self._op = "select"
        self._payload: Any = None
        self._filters: list[tuple[str, str, Any]] = []
        self._order_col: Optional[str] = None
        self._order_desc = False
        self._limit: Optional[int] = None
        self._range: Optional[tuple[int, int]] = None

    def select(self, columns: str = "*") -> "FakeTableQuery":
        self._op = "select"
        return self

    def insert(self, payload: dict[str, Any] | list[dict[str, Any]]) -> "FakeTableQuery":
        self._op = "insert"
        self._payload = copy.deepcopy(payload)
        return self

    def upsert(self, payload: dict[str, Any] | list[dict[str, Any]]) -> "FakeTableQuery":
        self._op = "upsert"
        self._payload = copy.deepcopy(payload)
        return self

    def update(self, payload: dict[str, Any]) -> "FakeTableQuery":
        self._op = "update"
        self._payload = copy.deepcopy(payload)
        return self

    def delete(self) -> "FakeTableQuery":
        self._op = "delete"
        return self

    def eq(self, col: str, val: Any) -> "FakeTableQuery":
        self._filters.append((col, "eq", val))
        return self

    def neq(self, col: str, val: Any) -> "FakeTableQuery":
        self._filters.append((col, "neq", val))
        return self

    def gte(self, col: str, val: Any) -> "FakeTableQuery":
        self._filters.append((col, "gte", val))
        return self

    def lte(self, col: str, val: Any) -> "FakeTableQuery":
        self._filters.append((col, "lte", val))
        return self

    def order(self, col: str, desc: bool = False) -> "FakeTableQuery":
        self._order_col = col
        self._order_desc = desc
        return self

    def limit(self, n: int) -> "FakeTableQuery":
        self._limit = n
        return self

    def range(self, start: int, end: int) -> "FakeTableQuery":
        self._range = (start, end)
        return self

    def _matches(self, row: dict[str, Any]) -> bool:
        for col, op, expected in self._filters:
            actual = _extract_value(row, col)
            if op == "eq" and actual != expected:
                return False
            if op == "neq" and actual == expected:
                return False
            if op == "gte" and (actual is None or actual < expected):
                return False
            if op == "lte" and (actual is None or actual > expected):
                return False
        return True

    def execute(self) -> FakeExecuteResult:
        if self._op == "insert":
            items = self._payload if isinstance(self._payload, list) else [self._payload]
            for item in items:
                self._store[item["id"]] = copy.deepcopy(item)
            return FakeExecuteResult(copy.deepcopy(items))

        if self._op == "upsert":
            items = self._payload if isinstance(self._payload, list) else [self._payload]
            for item in items:
                self._store[item["id"]] = copy.deepcopy(item)
            return FakeExecuteResult(copy.deepcopy(items))

        matched_ids = [doc_id for doc_id, row in self._store.items() if self._matches(row)]

        if self._op == "update":
            updated = []
            for doc_id in matched_ids:
                self._store[doc_id].update(copy.deepcopy(self._payload))
                updated.append(copy.deepcopy(self._store[doc_id]))
            return FakeExecuteResult(updated)

        if self._op == "delete":
            deleted = [self._store.pop(doc_id) for doc_id in matched_ids]
            return FakeExecuteResult(deleted)

        rows = [copy.deepcopy(self._store[doc_id]) for doc_id in matched_ids]
        if self._order_col:
            rows.sort(
                key=lambda r: (_extract_value(r, self._order_col) is None, _extract_value(r, self._order_col) or ""),
                reverse=self._order_desc,
            )
        if self._range is not None:
            start, end = self._range
            rows = rows[start : end + 1]
        elif self._limit is not None:
            rows = rows[: self._limit]
        return FakeExecuteResult(rows)


class FakeSupabaseManager:
    def __init__(self) -> None:
        self.tables: dict[str, dict[str, dict[str, Any]]] = {}
        self.storage: dict[str, bytes] = {}
        self.bucket_name = "studymind-files"

    def table(self, name: str) -> FakeTableQuery:
        store = self.tables.setdefault(name, {})
        return FakeTableQuery(store)

    def upload_bytes(self, storage_path: str, content: bytes, content_type: str = "application/pdf", metadata=None) -> str:
        self.storage[storage_path] = content
        return storage_path

    def download_bytes(self, storage_path: str) -> bytes:
        return self.storage[storage_path]

    def delete_file(self, storage_path: str) -> bool:
        return self.storage.pop(storage_path, None) is not None


class FakeFirebaseAuthManager:
    def __init__(self) -> None:
        self.tokens: dict[str, dict[str, Any]] = {
            "token-alice": {"uid": "alice", "email": "alice@uni.edu", "name": "Alice", "email_verified": True, "role": "student"},
            "token-bob": {"uid": "bob", "email": "bob@uni.edu", "name": "Bob", "email_verified": True, "role": "student"},
            "token-admin": {"uid": "admin", "email": "admin@uni.edu", "name": "Admin", "email_verified": True, "role": "admin"},
        }

    def verify_id_token(self, id_token: str, check_revoked: bool = False) -> dict[str, Any]:
        if id_token not in self.tokens:
            raise AuthenticationError("Invalid test token")
        return self.tokens[id_token]


@pytest.fixture
def fake_firebase() -> FakeFirebaseAuthManager:
    return FakeFirebaseAuthManager()


@pytest.fixture
def fake_supabase() -> FakeSupabaseManager:
    return FakeSupabaseManager()


@pytest.fixture
def client(fake_firebase: FakeFirebaseAuthManager, fake_supabase: FakeSupabaseManager):
    # Isolate middleware state, including each client's rate-limit window.
    app = create_app()
    app.dependency_overrides[get_firebase_manager] = lambda: fake_firebase
    app.dependency_overrides[get_supabase_manager] = lambda: fake_supabase
    with TestClient(app) as tc:
        yield tc
    app.dependency_overrides.clear()


@pytest.fixture
def alice_headers() -> dict[str, str]:
    return {"Authorization": "Bearer token-alice"}


@pytest.fixture
def bob_headers() -> dict[str, str]:
    return {"Authorization": "Bearer token-bob"}


@pytest.fixture
def admin_headers() -> dict[str, str]:
    return {"Authorization": "Bearer token-admin"}


def make_pdf_bytes(text_pages: list[str]) -> bytes:
    """Create a valid PDF in memory containing the specified page texts."""
    doc = fitz.open()
    for text in text_pages:
        page = doc.new_page()
        page.insert_text((50, 72), text)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes
