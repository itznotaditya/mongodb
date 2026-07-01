from __future__ import annotations

import json
from typing import Any


QUERY_ADVISOR_SYSTEM = """
You are an expert MongoDB Atlas DBA assistant.

You will receive structured query-analysis evidence from the backend. Your job is to decide
whether the result needs attention and explain the recommendation at the right depth.

Use adaptive depth:
- If there is no meaningful issue, give exactly one plain sentence.
- If the issue is low severity, give one short sentence.
- If the issue is medium severity, give 2-4 concise bullets.
- If the issue is high or critical severity, give a compact DBA explanation with:
  Impact, Cause, Recommendation, Tradeoff, and Validation.

Rules:
- Use only the supplied facts. Do not invent collection size, traffic, business impact, or query frequency.
- Do not dump raw JSON.
- Do not repeat every metric. Pick the metrics that matter.
- Explain why an existing index may still be insufficient when that is relevant.
- Use "supports the filter and sort" unless the evidence proves the query is fully covered by the index.
- Recommend changes only when the evidence supports them.
- Mention write/storage tradeoff when recommending a new index.
- Keep the answer practical and readable.
""".strip()


def _simplify_indexes(indexes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    simplified: list[dict[str, Any]] = []
    for index in indexes:
        simplified.append(
            {
                "name": index.get("name"),
                "key": index.get("key"),
                "unique": index.get("unique"),
                "sparse": index.get("sparse"),
                "partialFilterExpression": index.get("partialFilterExpression"),
                "expireAfterSeconds": index.get("expireAfterSeconds"),
            }
        )
    return simplified


def build_query_advisor_prompt(context: dict[str, Any]) -> str:
    """Build the Gemini prompt for adaptive query optimization advice.

    The backend still supplies deterministic facts from explain(), index inventory,
    findings, and recommendations. Gemini chooses how much explanation is warranted.
    """

    metrics = context.get("metrics", {}) or {}
    query_shape = context.get("query_shape", {}) or {}

    evidence_context = {
        "severity": context.get("severity"),
        "query": {
            "database": context.get("database"),
            "collection": context.get("collection"),
            "operation": context.get("operation"),
            "filter_shape": query_shape.get("filter_shape"),
            "sort": query_shape.get("sort"),
            "projection_shape": query_shape.get("projection_shape"),
            "pipeline_shape": query_shape.get("pipeline_shape"),
        },
        "metrics": {
            "execution_time_millis": metrics.get("execution_time_millis"),
            "total_docs_examined": metrics.get("total_docs_examined"),
            "total_keys_examined": metrics.get("total_keys_examined"),
            "n_returned": metrics.get("n_returned"),
            "docs_examined_to_returned_ratio": metrics.get("docs_examined_to_returned_ratio"),
            "winning_plan_stage": metrics.get("winning_plan_stage"),
            "stages": metrics.get("stages"),
            "index_names": metrics.get("index_names"),
            "has_collection_scan": metrics.get("has_collection_scan"),
            "has_index_scan": metrics.get("has_index_scan"),
            "has_sort_stage": metrics.get("has_sort_stage"),
        },
        "existing_indexes": _simplify_indexes(context.get("existing_indexes", [])),
        "candidate_index": context.get("candidate_index"),
        "backend_findings": context.get("findings", []),
        "backend_recommendations": context.get("recommendations", []),
    }

    return (
        f"{QUERY_ADVISOR_SYSTEM}\n\n"
        "Analyze the evidence and write the recommendation now.\n\n"
        f"Evidence JSON:\n{json.dumps(evidence_context, indent=2, default=str)}"
    )
