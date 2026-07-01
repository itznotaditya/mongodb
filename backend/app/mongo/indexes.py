from __future__ import annotations

from typing import Any


def normalize_index_key(key: Any) -> dict[str, int | str]:
    """Convert PyMongo's index key format into a normal dict.

    Index key may be a dict, SON, or list of tuples depending on source.
    """

    if isinstance(key, dict):
        return dict(key)
    if isinstance(key, list):
        return {str(k): v for k, v in key}
    try:
        return dict(key)
    except Exception:
        return {}


'''async def list_indexes(db: Any, collection_name: str) -> list[dict[str, Any]]:
    collection = db[collection_name]
    indexes: list[dict[str, Any]] = []
    async for idx in collection.list_indexes():
        data = dict(idx)
        data["key"] = normalize_index_key(data.get("key", {}))
        data.pop("ns", None)
        indexes.append(data)
    return indexes'''
async def list_indexes(db: Any, collection_name: str) -> list[dict[str, Any]]:
    collection = db[collection_name]
    indexes: list[dict[str, Any]] = []

    cursor = await collection.list_indexes()

    async for idx in cursor:
        data = dict(idx)
        data["key"] = normalize_index_key(data.get("key", {}))
        data.pop("ns", None)
        indexes.append(data)

    return indexes


def existing_index_covers_candidate(
    existing_indexes: list[dict[str, Any]], candidate: dict[str, int]
) -> bool:
    """Return true when an existing index has candidate as a prefix."""

    candidate_items = list(candidate.items())
    if not candidate_items:
        return False

    for idx in existing_indexes:
        key = normalize_index_key(idx.get("key", {}))
        key_items = list(key.items())
        if len(key_items) < len(candidate_items):
            continue
        if key_items[: len(candidate_items)] == candidate_items:
            return True
    return False
