from __future__ import annotations

from fastapi import APIRouter, Depends, Query

from app.core.auth import optional_dev_token
from app.core.config import Settings, get_settings
from app.services.atlas_inventory import AtlasInventoryService

router = APIRouter(
    prefix="/atlas-inventory",
    tags=["Atlas Inventory"],
    dependencies=[Depends(optional_dev_token)],
)


def get_service(settings: Settings = Depends(get_settings)) -> AtlasInventoryService:
    return AtlasInventoryService(settings)


@router.get("/projects")
async def list_projects(service: AtlasInventoryService = Depends(get_service)):
    return await service.list_projects()


@router.get("/clusters")
async def list_clusters(
    project_id: str | None = Query(default=None),
    service: AtlasInventoryService = Depends(get_service),
):
    return await service.list_clusters(project_id=project_id)


@router.get("/clusters/{cluster_name}")
async def get_cluster(
    cluster_name: str,
    project_id: str | None = Query(default=None),
    service: AtlasInventoryService = Depends(get_service),
):
    return await service.get_cluster(cluster_name=cluster_name, project_id=project_id)


@router.get("/alerts")
async def list_alerts(
    project_id: str | None = Query(default=None),
    status: str | None = Query(default=None, description="Optional alert status, e.g. OPEN"),
    service: AtlasInventoryService = Depends(get_service),
):
    return await service.list_alerts(project_id=project_id, status=status)


@router.get("/database-users")
async def list_database_users(
    project_id: str | None = Query(default=None),
    service: AtlasInventoryService = Depends(get_service),
):
    return await service.list_database_users(project_id=project_id)


@router.get("/network-access")
async def list_network_access(
    project_id: str | None = Query(default=None),
    service: AtlasInventoryService = Depends(get_service),
):
    return await service.list_network_access(project_id=project_id)


@router.get("/summary")
async def get_inventory_summary(
    project_id: str | None = Query(default=None),
    service: AtlasInventoryService = Depends(get_service),
):
    return await service.get_inventory_summary(project_id=project_id)