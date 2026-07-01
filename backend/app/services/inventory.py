from __future__ import annotations

from app.core.audit import AuditLogger
from app.core.policy import PolicyEngine
from app.mongo.client import MongoManager
from app.mongo.indexes import list_indexes


class InventoryService:
    def __init__(self, mongo: MongoManager, policy: PolicyEngine, audit: AuditLogger) -> None:
        self.mongo = mongo
        self.policy = policy
        self.audit = audit

    async def list_databases(self) -> list[str]:
        self.policy.assert_allowed("list_databases")
        databases = await self.mongo.list_database_names()
        await self.audit.log("databases_listed", {"count": len(databases)})
        return databases

    async def list_collections(self, database: str) -> list[str]:
        self.policy.assert_allowed("list_collections")
        collections = await self.mongo.db(database).list_collection_names()
        visible = [name for name in collections if not name.startswith("system.")]
        await self.audit.log("collections_listed", {"database": database, "count": len(visible)})
        return visible

    async def list_indexes(self, database: str, collection: str) -> list[dict]:
        self.policy.assert_allowed("list_indexes")
        indexes = await list_indexes(self.mongo.db(database), collection)
        await self.audit.log(
            "indexes_listed", {"database": database, "collection": collection, "count": len(indexes)}
        )
        return indexes
