from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class DocumentCreateRequest(BaseModel):
    document: dict[str, Any]


class DocumentUpdateRequest(BaseModel):
    set: dict[str, Any] = Field(default_factory=dict)
    unset: list[str] = Field(default_factory=list)


class DocumentListResponse(BaseModel):
    database: str
    collection: str
    count: int
    documents: list[dict[str, Any]]


class DocumentResponse(BaseModel):
    database: str
    collection: str
    document: dict[str, Any] | None


class WriteResultResponse(BaseModel):
    acknowledged: bool
    inserted_id: str | None = None
    matched_count: int | None = None
    modified_count: int | None = None
    deleted_count: int | None = None