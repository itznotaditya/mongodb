from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Request

from app.core.auth import optional_dev_token

router = APIRouter(prefix="/audit", tags=["audit"], dependencies=[Depends(optional_dev_token)])


def _clean(document: dict[str, Any]) -> dict[str, Any]:
    doc = dict(document)
    if "_id" in doc:
        doc["_id"] = str(doc["_id"])
    return doc


@router.get("/events")
async def list_audit_events(request: Request, limit: int = 50) -> dict[str, Any]:
    limit = max(1, min(limit, 200))
    cursor = request.app.state.mongo.internal_db()["audit_events"].find().sort("created_at", -1).limit(limit)
    events = [_clean(doc) async for doc in cursor]
    return {"events": events}
