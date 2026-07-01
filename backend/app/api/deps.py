from __future__ import annotations

from fastapi import Request

from app.atlas.admin_client import AtlasAdminClient
from app.core.audit import AuditLogger
from app.core.policy import PolicyEngine
from app.llm.provider import LLMProvider
from app.mongo.client import MongoManager
from app.services.atlas_inventory import AtlasInventoryService
from app.services.inventory import InventoryService
from app.services.query_optimizer import QueryOptimizerService
from app.services.crud import CrudService


def get_mongo(request: Request) -> MongoManager:
    return request.app.state.mongo


def get_policy(request: Request) -> PolicyEngine:
    return request.app.state.policy


def get_audit(request: Request) -> AuditLogger:
    return request.app.state.audit


def get_llm(request: Request) -> LLMProvider:
    return request.app.state.llm


def get_atlas_client(request: Request) -> AtlasAdminClient:
    return request.app.state.atlas


def get_inventory_service(request: Request) -> InventoryService:
    return InventoryService(get_mongo(request), get_policy(request), get_audit(request))


def get_query_optimizer_service(request: Request) -> QueryOptimizerService:
    return QueryOptimizerService(
        get_mongo(request), get_policy(request), get_audit(request), get_llm(request)
    )


def get_atlas_inventory_service(request: Request) -> AtlasInventoryService:
    return AtlasInventoryService(get_atlas_client(request), get_policy(request), get_audit(request))

def get_crud_service(request: Request) -> CrudService:
    return CrudService(get_mongo(request), get_policy(request), get_audit(request))
