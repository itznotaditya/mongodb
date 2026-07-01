from __future__ import annotations

import logging
from typing import Any

from app.core.config import Settings
from app.core.errors import ConfigurationError

logger = logging.getLogger(__name__)

try:
    from pymongo import AsyncMongoClient
except Exception:  # pragma: no cover - import-time guard for older pymongo versions
    AsyncMongoClient = None  # type: ignore[assignment]


class MongoManager:
    """Owns the async MongoDB client used by the app."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.client: Any | None = None

    async def connect(self) -> None:
        if self.client is not None:
            return
        if not self.settings.has_mongodb_uri:
            raise ConfigurationError("MONGODB_URI is required.")
        if AsyncMongoClient is None:
            raise ConfigurationError(
                "pymongo with AsyncMongoClient is required. Install pymongo>=4.13."
            )

        self.client = AsyncMongoClient(self.settings.mongo_uri_value)
        await self.client.admin.command("ping")
        logger.info("Connected to MongoDB.")

    async def close(self) -> None:
        if self.client is not None:
            await self.client.close()
            self.client = None
            logger.info("Closed MongoDB connection.")

    def require_client(self) -> Any:
        if self.client is None:
            raise ConfigurationError("MongoDB client is not initialized.")
        return self.client

    def db(self, name: str) -> Any:
        return self.require_client()[name]

    def internal_db(self) -> Any:
        return self.db(self.settings.internal_db_name)

    async def ping(self) -> dict[str, Any]:
        client = self.require_client()
        result = await client.admin.command("ping")
        return dict(result)

    async def list_database_names(self) -> list[str]:
        client = self.require_client()
        names = await client.list_database_names()
        hidden = {"admin", "local", "config", self.settings.internal_db_name}
        return [name for name in names if name not in hidden]
