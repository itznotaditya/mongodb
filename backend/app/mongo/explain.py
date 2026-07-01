'''
from __future__ import annotations

from typing import Any

from bson import ObjectId

from app.models.queries import ExplainMetrics, QueryAnalysisRequest


def _walk(value: Any):
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from _walk(child)
    elif isinstance(value, list):
        for child in value:
            yield from _walk(child)


def _first_stage(plan: Any) -> str | None:
    if isinstance(plan, dict):
        stage = plan.get("stage")
        if isinstance(stage, str):
            return stage
        for value in plan.values():
            found = _first_stage(value)
            if found:
                return found
    elif isinstance(plan, list):
        for item in plan:
            found = _first_stage(item)
            if found:
                return found
    return None


def _extract_execution_stats(explain: dict[str, Any]) -> dict[str, Any]:
    stats = explain.get("executionStats")
    if isinstance(stats, dict):
        return stats

    # Aggregations and sharded queries may nest executionStats inside stages or shard payloads.
    for node in _walk(explain):
        nested = node.get("executionStats")
        if isinstance(nested, dict):
            return nested
    return {}


def parse_explain_metrics(explain: dict[str, Any]) -> ExplainMetrics:
    execution_stats = _extract_execution_stats(explain)
    query_planner = explain.get("queryPlanner", {}) if isinstance(explain.get("queryPlanner"), dict) else {}
    winning_plan = query_planner.get("winningPlan") or execution_stats.get("executionStages") or explain

    stages: list[str] = []
    index_names: list[str] = []

    for node in _walk(explain):
        stage = node.get("stage")
        if isinstance(stage, str):
            stages.append(stage)
        index_name = node.get("indexName")
        if isinstance(index_name, str) and index_name not in index_names:
            index_names.append(index_name)

    n_returned = execution_stats.get("nReturned")
    total_docs_examined = execution_stats.get("totalDocsExamined")
    total_keys_examined = execution_stats.get("totalKeysExamined")
    execution_time_millis = execution_stats.get("executionTimeMillis")

    ratio: float | None = None
    if isinstance(total_docs_examined, int):
        if isinstance(n_returned, int) and n_returned > 0:
            ratio = round(total_docs_examined / n_returned, 2)
        elif total_docs_examined > 0:
            ratio = float(total_docs_examined)

    return ExplainMetrics(
        execution_time_millis=execution_time_millis if isinstance(execution_time_millis, int) else None,
        total_docs_examined=total_docs_examined if isinstance(total_docs_examined, int) else None,
        total_keys_examined=total_keys_examined if isinstance(total_keys_examined, int) else None,
        n_returned=n_returned if isinstance(n_returned, int) else None,
        docs_examined_to_returned_ratio=ratio,
        winning_plan_stage=_first_stage(winning_plan),
        stages=sorted(set(stages)),
        index_names=index_names,
        has_collection_scan="COLLSCAN" in stages,
        has_index_scan="IXSCAN" in stages,
        has_sort_stage="SORT" in stages,
    )


def build_explain_command(request: QueryAnalysisRequest) -> dict[str, Any]:
    if request.operation == "find":
        command: dict[str, Any] = {
            "find": request.collection,
            "filter": request.filter or {},
        }
        if request.sort:
            command["sort"] = request.sort
        if request.projection:
            command["projection"] = request.projection
        if request.limit is not None:
            command["limit"] = request.limit
        if request.skip is not None:
            command["skip"] = request.skip
        return {"explain": command, "verbosity": "executionStats"}

    if request.operation == "aggregate":
        command = {
            "aggregate": request.collection,
            "pipeline": request.pipeline or [],
            "cursor": {},
        }
        return {"explain": command, "verbosity": "executionStats"}

    raise ValueError(f"Unsupported operation: {request.operation}")


async def run_explain(db: Any, request: QueryAnalysisRequest) -> dict[str, Any]:
    command = build_explain_command(request)
    result = await db.command(command)
    return dict(result)
'''
from __future__ import annotations

from typing import Any

from bson import ObjectId

from app.models.queries import ExplainMetrics, QueryAnalysisRequest


def _walk(value: Any):
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from _walk(child)
    elif isinstance(value, list):
        for child in value:
            yield from _walk(child)


def _first_stage(plan: Any) -> str | None:
    if isinstance(plan, dict):
        stage = plan.get("stage")
        if isinstance(stage, str):
            return stage
        for value in plan.values():
            found = _first_stage(value)
            if found:
                return found
    elif isinstance(plan, list):
        for item in plan:
            found = _first_stage(item)
            if found:
                return found
    return None


def _convert_extended_json(value: Any) -> Any:
    """Convert supported Extended JSON values into real BSON values.

    Example:
    {"$oid": "59a47286cfa9a3a73e51e734"} -> ObjectId("59a47286cfa9a3a73e51e734")
    """

    if isinstance(value, dict):
        if set(value.keys()) == {"$oid"}:
            oid = value["$oid"]
            if isinstance(oid, str) and ObjectId.is_valid(oid):
                return ObjectId(oid)

        return {
            key: _convert_extended_json(child)
            for key, child in value.items()
        }

    if isinstance(value, list):
        return [
            _convert_extended_json(child)
            for child in value
        ]

    return value


def _extract_execution_stats(explain: dict[str, Any]) -> dict[str, Any]:
    stats = explain.get("executionStats")
    if isinstance(stats, dict):
        return stats

    # Aggregations and sharded queries may nest executionStats inside stages or shard payloads.
    for node in _walk(explain):
        nested = node.get("executionStats")
        if isinstance(nested, dict):
            return nested
    return {}


def parse_explain_metrics(explain: dict[str, Any]) -> ExplainMetrics:
    execution_stats = _extract_execution_stats(explain)
    query_planner = explain.get("queryPlanner", {}) if isinstance(explain.get("queryPlanner"), dict) else {}
    winning_plan = query_planner.get("winningPlan") or execution_stats.get("executionStages") or explain

    stages: list[str] = []
    index_names: list[str] = []

    for node in _walk(explain):
        stage = node.get("stage")
        if isinstance(stage, str):
            stages.append(stage)
        index_name = node.get("indexName")
        if isinstance(index_name, str) and index_name not in index_names:
            index_names.append(index_name)

    n_returned = execution_stats.get("nReturned")
    total_docs_examined = execution_stats.get("totalDocsExamined")
    total_keys_examined = execution_stats.get("totalKeysExamined")
    execution_time_millis = execution_stats.get("executionTimeMillis")

    ratio: float | None = None
    if isinstance(total_docs_examined, int):
        if isinstance(n_returned, int) and n_returned > 0:
            ratio = round(total_docs_examined / n_returned, 2)
        elif total_docs_examined > 0:
            ratio = float(total_docs_examined)

    return ExplainMetrics(
        execution_time_millis=execution_time_millis if isinstance(execution_time_millis, int) else None,
        total_docs_examined=total_docs_examined if isinstance(total_docs_examined, int) else None,
        total_keys_examined=total_keys_examined if isinstance(total_keys_examined, int) else None,
        n_returned=n_returned if isinstance(n_returned, int) else None,
        docs_examined_to_returned_ratio=ratio,
        winning_plan_stage=_first_stage(winning_plan),
        stages=sorted(set(stages)),
        index_names=index_names,
        has_collection_scan="COLLSCAN" in stages,
        has_index_scan="IXSCAN" in stages,
        has_sort_stage="SORT" in stages,
    )


def build_explain_command(request: QueryAnalysisRequest) -> dict[str, Any]:
    filter_doc = _convert_extended_json(request.filter or {})
    sort_doc = _convert_extended_json(request.sort or {})
    projection_doc = _convert_extended_json(request.projection or {})
    pipeline = _convert_extended_json(request.pipeline or [])

    if request.operation == "find":
        command: dict[str, Any] = {
            "find": request.collection,
            "filter": filter_doc,
        }

        if sort_doc:
            command["sort"] = sort_doc

        if projection_doc:
            command["projection"] = projection_doc

        if request.limit is not None:
            command["limit"] = request.limit

        if request.skip is not None:
            command["skip"] = request.skip

        return {
            "explain": command,
            "verbosity": "executionStats",
        }

    if request.operation == "aggregate":
        command = {
            "aggregate": request.collection,
            "pipeline": pipeline,
            "cursor": {},
        }

        return {
            "explain": command,
            "verbosity": "executionStats",
        }

    raise ValueError(f"Unsupported operation: {request.operation}")


async def run_explain(db: Any, request: QueryAnalysisRequest) -> dict[str, Any]:
    command = build_explain_command(request)
    result = await db.command(command)
    return dict(result)