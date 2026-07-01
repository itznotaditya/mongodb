from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Query

from app.api.deps import get_mongo
from app.core.auth import optional_dev_token
from app.models.crud import (
    DocumentCreateRequest,
    DocumentListResponse,
    DocumentResponse,
    DocumentUpdateRequest,
    WriteResultResponse,
)
from app.services.crud import CrudService

router = APIRouter(
    prefix="/crud",
    tags=["CRUD"],
    dependencies=[Depends(optional_dev_token)],
)


def get_crud_service(db_client: Any = Depends(get_mongo)) -> CrudService:
    return CrudService(db_client)


@router.get("/{database}/{collection}", response_model=DocumentListResponse)
async def list_documents(
    database: str,
    collection: str,
    limit: int = Query(default=25, ge=1, le=100),
    skip: int = Query(default=0, ge=0),
    service: CrudService = Depends(get_crud_service),
) -> DocumentListResponse:
    return await service.list_documents(
        database=database,
        collection=collection,
        limit=limit,
        skip=skip,
    )


@router.get("/{database}/{collection}/{document_id}", response_model=DocumentResponse)
async def get_document(
    database: str,
    collection: str,
    document_id: str,
    service: CrudService = Depends(get_crud_service),
) -> DocumentResponse:
    return await service.get_document(
        database=database,
        collection=collection,
        document_id=document_id,
    )


@router.post("/{database}/{collection}", response_model=WriteResultResponse)
async def create_document(
    database: str,
    collection: str,
    request: DocumentCreateRequest,
    service: CrudService = Depends(get_crud_service),
) -> WriteResultResponse:
    return await service.create_document(
        database=database,
        collection=collection,
        document=request.document,
    )


@router.patch("/{database}/{collection}/{document_id}", response_model=WriteResultResponse)
async def update_document(
    database: str,
    collection: str,
    document_id: str,
    request: DocumentUpdateRequest,
    service: CrudService = Depends(get_crud_service),
) -> WriteResultResponse:
    return await service.update_document(
        database=database,
        collection=collection,
        document_id=document_id,
        set_fields=request.set,
        unset_fields=request.unset,
    )


@router.delete("/{database}/{collection}/{document_id}", response_model=WriteResultResponse)
async def delete_document(
    database: str,
    collection: str,
    document_id: str,
    service: CrudService = Depends(get_crud_service),
) -> WriteResultResponse:
    return await service.delete_document(
        database=database,
        collection=collection,
        document_id=document_id,
    )