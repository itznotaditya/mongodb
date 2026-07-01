from __future__ import annotations

from fastapi import APIRouter, Depends, Query

from app.api.deps import get_atlas_inventory_service
from app.core.auth import optional_dev_token
from app.models.atlas import AtlasAlertsResponse, AtlasClustersResponse, AtlasProjectsResponse
from app.services.atlas_inventory import AtlasInventoryService

router = APIRouter(
    prefix="/atlas",
    tags=["atlas inventory"],
    dependencies=[Depends(optional_dev_token)],
)


@router.get("/projects", response_model=AtlasProjectsResponse)
async def list_projects(
    service: AtlasInventoryService = Depends(get_atlas_inventory_service),
) -> AtlasProjectsResponse:
    result = await service.list_projects()
    return AtlasProjectsResponse(projects=result["projects"])


@router.get("/clusters", response_model=AtlasClustersResponse)
async def list_clusters(
    project_id: str | None = Query(default=None),
    service: AtlasInventoryService = Depends(get_atlas_inventory_service),
) -> AtlasClustersResponse:
    result = await service.list_clusters(project_id=project_id)
    return AtlasClustersResponse(
        project_id=result["project_id"],
        clusters=result["clusters"],
    )


@router.get("/alerts", response_model=AtlasAlertsResponse)
async def list_alerts(
    project_id: str | None = Query(default=None),
    service: AtlasInventoryService = Depends(get_atlas_inventory_service),
) -> AtlasAlertsResponse:
    result = await service.list_alerts(project_id=project_id)
    return AtlasAlertsResponse(
        project_id=result["project_id"],
        alerts=result["alerts"],
    )