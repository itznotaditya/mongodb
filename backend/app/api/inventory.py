from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import get_inventory_service
from app.core.auth import optional_dev_token
from app.models.inventory import CollectionListResponse, DatabaseListResponse, IndexListResponse
from app.services.inventory import InventoryService

router = APIRouter(tags=["database inventory"], dependencies=[Depends(optional_dev_token)])


@router.get("/databases", response_model=DatabaseListResponse)
async def list_databases(service: InventoryService = Depends(get_inventory_service)) -> DatabaseListResponse:
    return DatabaseListResponse(databases=await service.list_databases())


@router.get("/databases/{database}/collections", response_model=CollectionListResponse)
async def list_collections(
    database: str,
    service: InventoryService = Depends(get_inventory_service),
) -> CollectionListResponse:
    return CollectionListResponse(database=database, collections=await service.list_collections(database))


@router.get("/databases/{database}/collections/{collection}/indexes", response_model=IndexListResponse)
async def list_collection_indexes(
    database: str,
    collection: str,
    service: InventoryService = Depends(get_inventory_service),
) -> IndexListResponse:
    return IndexListResponse(
        database=database,
        collection=collection,
        indexes=await service.list_indexes(database, collection),
    )
