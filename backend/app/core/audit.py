from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from app.mongo.client import MongoManager


class AuditLogger:
    def __init__(self, mongo: MongoManager) -> None:
        self.mongo = mongo

    async def log(
        self,
        event_type: str,
        payload: dict[str, Any] | None = None,
        actor: str = "system",
        request_id: str | None = None,
    ) -> None:
        document = {
            "event_type": event_type,
            "actor": actor,
            "request_id": request_id,
            "payload": payload or {},
            "created_at": datetime.now(UTC),
        }
        await self.mongo.internal_db()["audit_events"].insert_one(document)
