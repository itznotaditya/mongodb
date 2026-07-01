from __future__ import annotations

from typing import Any

from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str
    app: str
    environment: str
    mongo: dict[str, Any]
    llm_provider: str
    read_only_mode: bool
