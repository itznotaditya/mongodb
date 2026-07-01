from __future__ import annotations

from typing import Any

from pydantic import BaseModel


class AtlasProjectsResponse(BaseModel):
    projects: list[dict[str, Any]]


class AtlasClustersResponse(BaseModel):
    project_id: str
    clusters: list[dict[str, Any]]


class AtlasAlertsResponse(BaseModel):
    project_id: str
    alerts: list[dict[str, Any]]
