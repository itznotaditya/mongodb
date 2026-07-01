from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from app.api.deps import get_mongo
from app.core.config import get_settings
from app.core.auth import optional_dev_token
from app.models.health import HealthResponse
from app.mongo.client import MongoManager

router = APIRouter(prefix="/health", tags=["health"])


@router.get("", response_model=HealthResponse, dependencies=[Depends(optional_dev_token)])
async def health(request: Request, mongo: MongoManager = Depends(get_mongo)) -> HealthResponse:
    settings = get_settings()
    try:
        mongo_result = await mongo.ping()
        mongo_status = {"status": "ok", "details": mongo_result}
        status = "ok"
    except Exception as exc:
        mongo_status = {"status": "error", "error": str(exc)}
        status = "degraded"

    return HealthResponse(
        status=status,
        app=settings.app_name,
        environment=settings.app_env,
        mongo=mongo_status,
        llm_provider=settings.llm_provider,
        read_only_mode=settings.read_only_mode,
    )
