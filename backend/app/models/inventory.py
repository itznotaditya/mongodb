from __future__ import annotations

from typing import Any

from pydantic import BaseModel


class DatabaseListResponse(BaseModel):
    databases: list[str]


class CollectionListResponse(BaseModel):
    database: str
    collections: list[str]


class IndexListResponse(BaseModel):
    database: str
    collection: str
    indexes: list[dict[str, Any]]
