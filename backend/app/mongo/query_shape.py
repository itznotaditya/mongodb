from __future__ import annotations

import hashlib
import json
from typing import Any


RANGE_OPERATORS = {"$gt", "$gte", "$lt", "$lte"}
EQUALITY_OPERATORS = {"$eq"}
IGNORED_OPERATORS = {"$comment"}


def stable_json(value: Any) -> str:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), default=str)


def hash_query_shape(shape: dict[str, Any]) -> str:
    return hashlib.sha256(stable_json(shape).encode("utf-8")).hexdigest()[:24]


def is_operator_dict(value: Any) -> bool:
    return isinstance(value, dict) and any(str(k).startswith("$") for k in value)


def extract_filter_fields(filter_doc: dict[str, Any]) -> tuple[list[str], list[str], list[str]]:
    """Return equality fields, range fields, and other fields from a MongoDB filter.

    This intentionally handles common query shapes first. `$or`, `$and`, `$elemMatch`,
    and deeply nested complex queries are marked as `other` for now and can be expanded.
    """

    equality: list[str] = []
    range_fields: list[str] = []
    other: list[str] = []

    for field, value in filter_doc.items():
        if field in IGNORED_OPERATORS:
            continue
        if field.startswith("$"):
            other.append(field)
            continue

        if not is_operator_dict(value):
            equality.append(field)
            continue

        operators = set(value.keys())
        if operators & EQUALITY_OPERATORS:
            equality.append(field)
        elif operators & RANGE_OPERATORS:
            range_fields.append(field)
        else:
            other.append(field)

    return equality, range_fields, other


def candidate_compound_index(
    filter_doc: dict[str, Any], sort_doc: dict[str, int] | None
) -> dict[str, int]:
    """Generate a simple candidate compound index from filter and sort.

    Heuristic:
    1. Equality fields first.
    2. Sort fields next.
    3. Range fields last if not already present.

    This is intentionally conservative and should be scored against real explain output.
    """

    equality, range_fields, _other = extract_filter_fields(filter_doc)
    candidate: dict[str, int] = {}

    for field in equality:
        candidate[field] = 1

    if sort_doc:
        for field, direction in sort_doc.items():
            if field not in candidate:
                candidate[field] = -1 if int(direction) < 0 else 1

    for field in range_fields:
        if field not in candidate:
            candidate[field] = 1

    return candidate


def redact_values(value: Any) -> Any:
    """Keep query shape while removing literal values."""

    if isinstance(value, dict):
        redacted: dict[str, Any] = {}
        for k, v in value.items():
            if str(k).startswith("$"):
                redacted[k] = redact_values(v)
            elif isinstance(v, dict):
                redacted[k] = redact_values(v)
            else:
                redacted[k] = "?"
        return redacted
    if isinstance(value, list):
        return [redact_values(item) for item in value]
    return "?"
