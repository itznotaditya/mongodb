from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class AssistantAskRequest(BaseModel):
    question: str
    context: dict[str, Any] = Field(default_factory=dict)


class AssistantAskResponse(BaseModel):
    answer: str
    used_tools: list[str] = Field(default_factory=list)
    notes: list[str] = Field(default_factory=list)
