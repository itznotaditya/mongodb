from __future__ import annotations

from typing import Any

from bson import ObjectId
from fastapi import HTTPException, status
from pymongo import ASCENDING


def serialize_mongo_value(value: Any) -> Any:
    if isinstance(value, ObjectId):
        return str(value)

    if isinstance(value, list):
        return [serialize_mongo_value(item) for item in value]

    if isinstance(value, dict):
        return {
            key: serialize_mongo_value(val)
            for key, val in value.items()
        }

    return value


def parse_document_id(document_id: str) -> ObjectId | str:
    if ObjectId.is_valid(document_id):
        return ObjectId(document_id)

    return document_id


def reject_dangerous_keys(data: dict[str, Any]) -> None:
    for key, value in data.items():
        if key.startswith("$"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Field name cannot start with '$': {key}",
            )

        if "." in key:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Field name cannot contain '.': {key}",
            )

        if isinstance(value, dict):
            reject_dangerous_keys(value)


class CrudService:
    def __init__(self, mongo: Any, policy: Any | None = None, audit: Any | None = None) -> None:
        self.mongo = mongo
        self.policy = policy
        self.audit = audit

    def _collection(self, database: str, collection: str) -> Any:
        return self.mongo.client[database][collection]

    async def list_documents(
        self,
        database: str,
        collection: str,
        limit: int = 25,
        skip: int = 0,
    ) -> dict[str, Any]:
        limit = min(max(limit, 1), 100)
        skip = max(skip, 0)

        coll = self._collection(database, collection)

        cursor = coll.find({}).sort("_id", ASCENDING).skip(skip).limit(limit)

        documents = []
        async for document in cursor:
            documents.append(serialize_mongo_value(document))

        return {
            "database": database,
            "collection": collection,
            "count": len(documents),
            "documents": documents,
        }

    async def get_document(
        self,
        database: str,
        collection: str,
        document_id: str,
    ) -> dict[str, Any]:
        coll = self._collection(database, collection)

        parsed_id = parse_document_id(document_id)
        document = await coll.find_one({"_id": parsed_id})

        return {
            "database": database,
            "collection": collection,
            "document": serialize_mongo_value(document) if document else None,
        }

    async def create_document(
        self,
        database: str,
        collection: str,
        document: dict[str, Any],
    ) -> dict[str, Any]:
        reject_dangerous_keys(document)

        coll = self._collection(database, collection)
        result = await coll.insert_one(document)

        return {
            "acknowledged": result.acknowledged,
            "inserted_id": str(result.inserted_id),
        }

    async def update_document(
        self,
        database: str,
        collection: str,
        document_id: str,
        set_fields: dict[str, Any],
        unset_fields: list[str],
    ) -> dict[str, Any]:
        reject_dangerous_keys(set_fields)

        update_doc: dict[str, Any] = {}

        if set_fields:
            update_doc["$set"] = set_fields

        if unset_fields:
            update_doc["$unset"] = {
                field: ""
                for field in unset_fields
            }

        if not update_doc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Update request must include at least one set or unset field.",
            )

        coll = self._collection(database, collection)
        parsed_id = parse_document_id(document_id)

        result = await coll.update_one(
            {"_id": parsed_id},
            update_doc,
        )

        return {
            "acknowledged": result.acknowledged,
            "matched_count": result.matched_count,
            "modified_count": result.modified_count,
        }

    async def delete_document(
        self,
        database: str,
        collection: str,
        document_id: str,
    ) -> dict[str, Any]:
        coll = self._collection(database, collection)
        parsed_id = parse_document_id(document_id)

        result = await coll.delete_one({"_id": parsed_id})

        return {
            "acknowledged": result.acknowledged,
            "deleted_count": result.deleted_count,
        }