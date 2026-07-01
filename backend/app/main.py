from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from typing import AsyncIterator

import httpx
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.api import atlas_inventory

from app.api import assistant, audit, health, inventory, queries
from app.atlas.admin_client import AtlasAdminClient
from app.core.audit import AuditLogger
from app.core.config import get_settings
from app.core.errors import ConfigurationError, PolicyViolation
from app.core.logging import configure_logging
from app.core.policy import PolicyEngine
from app.llm.provider import build_llm_provider
from app.mongo.client import MongoManager
from app.api import crud

settings = get_settings()
configure_logging(settings)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    mongo = MongoManager(settings)
    await mongo.connect()

    app.state.mongo = mongo
    app.state.policy = PolicyEngine(settings)
    app.state.audit = AuditLogger(mongo)
    app.state.llm = build_llm_provider(settings)
    app.state.atlas = AtlasAdminClient(settings)

    logger.info("AI DBA Assistant backend started.")
    try:
        yield
    finally:
        await mongo.close()
        logger.info("AI DBA Assistant backend stopped.")


app = FastAPI(
    title=settings.app_name,
    description="AI DBA Assistant for MongoDB Atlas - Phase 0-2 starter backend.",
    version="0.1.0",
    lifespan=lifespan,
)

# Development-friendly CORS. Tighten this before production.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(ConfigurationError)
async def configuration_error_handler(request: Request, exc: ConfigurationError) -> JSONResponse:
    return JSONResponse(status_code=500, content={"error": "configuration_error", "detail": str(exc)})


@app.exception_handler(PolicyViolation)
async def policy_violation_handler(request: Request, exc: PolicyViolation) -> JSONResponse:
    return JSONResponse(status_code=403, content={"error": "policy_violation", "detail": str(exc)})


@app.exception_handler(httpx.HTTPStatusError)
async def http_error_handler(request: Request, exc: httpx.HTTPStatusError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.response.status_code,
        content={
            "error": "external_http_error",
            "detail": exc.response.text,
            "url": str(exc.request.url),
        },
    )


@app.get("/")
async def root() -> dict[str, str]:
    return {
        "name": settings.app_name,
        "version": "0.1.0",
        "docs": "/docs",
        "health": f"{settings.api_v1_prefix}/health",
    }


app.include_router(health.router, prefix=settings.api_v1_prefix)
app.include_router(inventory.router, prefix=settings.api_v1_prefix)
app.include_router(queries.router, prefix=settings.api_v1_prefix)
#app.include_router(atlas.router, prefix=settings.api_v1_prefix)
app.include_router(assistant.router, prefix=settings.api_v1_prefix)
app.include_router(audit.router, prefix=settings.api_v1_prefix)
app.include_router(atlas_inventory.router, prefix=settings.api_v1_prefix)
app.include_router(crud.router, prefix=settings.api_v1_prefix)