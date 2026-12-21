"""Generic Supabase Postgres repository with JSONB document storage, pagination, and ownership checks."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from app.core.exceptions import AuthorizationError, ExternalServiceError, NotFoundError
from app.core.logging import get_logger
from app.database.supabase_client import SupabaseManager, get_supabase_manager

logger = get_logger(__name__)

TOP_LEVEL_COLUMNS = {"id", "owner_id", "created_at", "updated_at"}


def utc_now_iso() -> str:
    """Return current UTC timestamp in ISO-8601 format."""
    return datetime.now(timezone.utc).isoformat()


def _column_expr(field: str) -> str:
    """Map a logical field name to its Postgres / PostgREST column expression."""
    if field in TOP_LEVEL_COLUMNS:
        return field
    return f"data->>{field}"


def _filter_value(field: str, value: Any) -> Any:
    """Convert non-string JSON filter values to text when matching via ->>."""
    if field in TOP_LEVEL_COLUMNS:
        return value
    if isinstance(value, bool):
        return "true" if value else "false"
    return str(value)


def _row_to_dict(row: dict[str, Any]) -> dict[str, Any]:
    """Flatten a Postgres (id, owner_id, data, created_at, updated_at) row into a dict."""
    payload = dict(row.get("data") or {})
    payload["id"] = row["id"]
    if row.get("owner_id") is not None:
        payload.setdefault("owner_id", row["owner_id"])
    if row.get("created_at") is not None:
        payload.setdefault("created_at", row["created_at"])
    if row.get("updated_at") is not None:
        payload["updated_at"] = row["updated_at"]
    return payload


def _dict_to_row(doc_id: str, data: dict[str, Any], created_at: str, updated_at: str) -> dict[str, Any]:
    clean = {k: v for k, v in data.items() if k not in {"id"}}
    clean.setdefault("created_at", created_at)
    clean["updated_at"] = updated_at
    return {
        "id": doc_id,
        "owner_id": clean.get("owner_id"),
        "data": clean,
        "created_at": clean["created_at"],
        "updated_at": updated_at,
    }


class BaseRepository:
    """Reusable repository wrapping a single Supabase Postgres table."""

    collection_name: str = ""

    def __init__(self, db: Optional[SupabaseManager] = None) -> None:
        if not self.collection_name:
            raise ValueError("Subclasses must define collection_name")
        self._db = db or get_supabase_manager()

    @property
    def _table(self):
        return self._db.table(self.collection_name)

    def create(
        self,
        data: dict[str, Any],
        doc_id: Optional[str] = None,
    ) -> dict[str, Any]:
        record_id = doc_id or str(uuid.uuid4())
        now = utc_now_iso()
        row = _dict_to_row(record_id, data, created_at=data.get("created_at", now), updated_at=now)
        try:
            self._table.insert(row).execute()
            return _row_to_dict(row)
        except Exception as exc:
            logger.error("Create failed in %s: %s", self.collection_name, exc)
            raise ExternalServiceError(f"Failed to save record in {self.collection_name}") from exc

    def get_by_id(self, doc_id: str) -> Optional[dict[str, Any]]:
        try:
            res = self._table.select("*").eq("id", doc_id).limit(1).execute()
            rows = res.data or []
            if not rows:
                return None
            return _row_to_dict(rows[0])
        except Exception as exc:
            logger.error("Get failed in %s/%s: %s", self.collection_name, doc_id, exc)
            raise ExternalServiceError(f"Failed to fetch record from {self.collection_name}") from exc

    def get_or_404(self, doc_id: str) -> dict[str, Any]:
        record = self.get_by_id(doc_id)
        if record is None:
            raise NotFoundError(f"{self.collection_name} record '{doc_id}' not found")
        return record

    def get_owned_or_404(
        self,
        doc_id: str,
        owner_id: str,
        owner_field: str = "owner_id",
    ) -> dict[str, Any]:
        record = self.get_or_404(doc_id)
        if record.get(owner_field) != owner_id:
            raise AuthorizationError("You do not have permission to access this resource")
        return record

    def update(self, doc_id: str, updates: dict[str, Any]) -> dict[str, Any]:
        existing = self.get_or_404(doc_id)
        now = utc_now_iso()
        merged = {**existing, **updates, "updated_at": now}
        row = _dict_to_row(
            doc_id,
            merged,
            created_at=str(existing.get("created_at") or now),
            updated_at=now,
        )
        try:
            self._table.update(
                {
                    "owner_id": row["owner_id"],
                    "data": row["data"],
                    "updated_at": now,
                }
            ).eq("id", doc_id).execute()
            return _row_to_dict(row)
        except Exception as exc:
            logger.error("Update failed in %s/%s: %s", self.collection_name, doc_id, exc)
            raise ExternalServiceError(f"Failed to update record in {self.collection_name}") from exc

    def upsert(self, doc_id: str, data: dict[str, Any]) -> dict[str, Any]:
        existing = self.get_by_id(doc_id)
        now = utc_now_iso()
        merged = {**(existing or {}), **data}
        created_at = str(merged.get("created_at") or now)
        row = _dict_to_row(doc_id, merged, created_at=created_at, updated_at=now)
        try:
            self._table.upsert(row).execute()
            return _row_to_dict(row)
        except Exception as exc:
            logger.error("Upsert failed in %s/%s: %s", self.collection_name, doc_id, exc)
            raise ExternalServiceError(f"Failed to upsert record in {self.collection_name}") from exc

    def delete(self, doc_id: str) -> bool:
        existing = self.get_by_id(doc_id)
        if existing is None:
            return False
        try:
            self._table.delete().eq("id", doc_id).execute()
            return True
        except Exception as exc:
            logger.error("Delete failed in %s/%s: %s", self.collection_name, doc_id, exc)
            raise ExternalServiceError(f"Failed to delete record in {self.collection_name}") from exc

    def list_where(
        self,
        filters: Optional[list[tuple[str, str, Any]]] = None,
        order_by: Optional[str] = None,
        descending: bool = True,
        limit: int = 20,
        cursor: Optional[str] = None,
    ) -> tuple[list[dict[str, Any]], Optional[str]]:
        """Query table rows with equality/range filters and offset/id cursor pagination."""
        try:
            query = self._table.select("*")
            for field, op, value in filters or []:
                col = _column_expr(field)
                val = _filter_value(field, value)
                if op == "==":
                    query = query.eq(col, val)
                elif op == ">=":
                    query = query.gte(col, val)
                elif op == "<=":
                    query = query.lte(col, val)
                elif op == "!=":
                    query = query.neq(col, val)

            if order_by:
                query = query.order(_column_expr(order_by), desc=descending)

            offset = 0
            if cursor:
                try:
                    offset = max(0, int(cursor))
                except ValueError:
                    offset = 0

            bounded_limit = max(1, min(limit, 100))
            query = query.range(offset, offset + bounded_limit)
            res = query.execute()
            rows = res.data or []
            has_more = len(rows) > bounded_limit
            page_rows = rows[:bounded_limit]
            items = [_row_to_dict(r) for r in page_rows]
            next_cursor = str(offset + bounded_limit) if has_more else None
            return items, next_cursor
        except Exception as exc:
            logger.error("Query failed in %s: %s", self.collection_name, exc)
            raise ExternalServiceError(f"Failed to query {self.collection_name}") from exc

    def list_by_owner(
        self,
        owner_id: str,
        owner_field: str = "owner_id",
        limit: int = 20,
        cursor: Optional[str] = None,
        order_by: str = "created_at",
    ) -> tuple[list[dict[str, Any]], Optional[str]]:
        return self.list_where(
            filters=[(owner_field, "==", owner_id)],
            order_by=order_by,
            descending=True,
            limit=limit,
            cursor=cursor,
        )

    def batch_create(self, records: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """Persist multiple rows in chunks of 400."""
        if not records:
            return []
        now = utc_now_iso()
        rows: list[dict[str, Any]] = []
        saved: list[dict[str, Any]] = []
        for item in records:
            record_id = item.get("id") or str(uuid.uuid4())
            row = _dict_to_row(record_id, item, created_at=str(item.get("created_at") or now), updated_at=now)
            rows.append(row)
            saved.append(_row_to_dict(row))

        chunk_size = 400
        try:
            for start in range(0, len(rows), chunk_size):
                self._table.upsert(rows[start : start + chunk_size]).execute()
            return saved
        except Exception as exc:
            logger.error("Batch create failed in %s: %s", self.collection_name, exc)
            raise ExternalServiceError(f"Failed to batch-save records in {self.collection_name}") from exc
