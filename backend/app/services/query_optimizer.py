from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from app.core.audit import AuditLogger
from app.core.policy import PolicyEngine
from app.llm.prompts import build_query_advisor_prompt
from app.llm.provider import LLMProvider
from app.models.queries import (
    ExplainMetrics,
    Finding,
    QueryAnalysisRequest,
    QueryAnalysisResponse,
    Recommendation,
)
from app.mongo.client import MongoManager
from app.mongo.explain import parse_explain_metrics, run_explain
from app.mongo.indexes import existing_index_covers_candidate, list_indexes
from app.mongo.query_shape import candidate_compound_index, hash_query_shape, redact_values


SEVERITY_ORDER = ["info", "low", "medium", "high", "critical"]


def max_severity(values: list[str]) -> str:
    if not values:
        return "info"
    return max(values, key=lambda item: SEVERITY_ORDER.index(item))


def _js_key(field: str) -> str:
    if "." in field or "$" in field or "-" in field or " " in field:
        return f'"{field}"'
    return field


def create_index_command(collection: str, index: dict[str, int]) -> str:
    pairs = ", ".join(
        f"{_js_key(field)}: {direction}"
        for field, direction in index.items()
    )
    return f"db.{collection}.createIndex({{ {pairs} }})"


class QueryOptimizerService:
    def __init__(
        self,
        mongo: MongoManager,
        policy: PolicyEngine,
        audit: AuditLogger,
        llm: LLMProvider,
    ) -> None:
        self.mongo = mongo
        self.policy = policy
        self.audit = audit
        self.llm = llm

    async def analyze(self, request: QueryAnalysisRequest) -> QueryAnalysisResponse:
        self.policy.assert_allowed("analyze_query")
        self.policy.assert_allowed("run_explain")

        db = self.mongo.db(request.database)
        explain = await run_explain(db, request)
        metrics = parse_explain_metrics(explain)
        existing_indexes = await list_indexes(db, request.collection)

        query_shape = {
            "database": request.database,
            "collection": request.collection,
            "operation": request.operation,
            "filter_shape": redact_values(request.filter),
            "sort": request.sort,
            "projection_shape": redact_values(request.projection),
            "pipeline_shape": redact_values(request.pipeline),
        }
        query_hash = hash_query_shape(query_shape)

        candidate_index = None
        if request.operation == "find":
            candidate_index = candidate_compound_index(request.filter, request.sort)
            if not candidate_index:
                candidate_index = None

        findings = self._build_findings(metrics, request, candidate_index, existing_indexes)
        recommendations = self._build_recommendations(
            metrics=metrics,
            request=request,
            findings=findings,
            candidate_index=candidate_index,
            existing_indexes=existing_indexes,
        )
        severity = max_severity([finding.severity for finding in findings])  # type: ignore[arg-type]
        summary = self._summary(severity, findings)

        llm_explanation = None
        if request.use_llm:
            context = {
                "query_hash": query_hash,
                "database": request.database,
                "collection": request.collection,
                "operation": request.operation,
                "query_shape": query_shape,
                "severity": severity,
                "metrics": metrics.model_dump(),
                "findings": [f.model_dump() for f in findings],
                "recommendations": [r.model_dump() for r in recommendations],
                "candidate_index": candidate_index,
                "existing_indexes": existing_indexes,
            }
            try:
                llm_explanation = await self.llm.generate_text(build_query_advisor_prompt(context), context)
            except Exception as exc:
                llm_explanation = f"LLM explanation unavailable: {exc}"

        response = QueryAnalysisResponse(
            query_hash=query_hash,
            database=request.database,
            collection=request.collection,
            operation=request.operation,
            summary=summary,
            severity=severity,  # type: ignore[arg-type]
            metrics=metrics,
            existing_indexes=existing_indexes,
            candidate_index=candidate_index,
            findings=findings,
            recommendations=recommendations,
            llm_explanation=llm_explanation,
        )

        await self._store_analysis(request, response, explain)
        return response

    def _build_findings(
        self,
        metrics: ExplainMetrics,
        request: QueryAnalysisRequest,
        candidate_index: dict[str, int] | None,
        existing_indexes: list[dict[str, Any]],
    ) -> list[Finding]:
        findings: list[Finding] = []

        if metrics.has_collection_scan:
            findings.append(
                Finding(
                    code="collection_scan",
                    severity="high",
                    message="MongoDB used a collection scan for this query.",
                    evidence={"stages": metrics.stages},
                )
            )

        if metrics.has_sort_stage:
            findings.append(
                Finding(
                    code="blocking_sort",
                    severity="medium",
                    message="The query plan includes a SORT stage, which can be expensive on large result sets.",
                    evidence={"stages": metrics.stages, "sort": request.sort},
                )
            )

        ratio = metrics.docs_examined_to_returned_ratio
        if ratio is not None:
            if ratio >= 1000:
                severity = "critical"
            elif ratio >= 100:
                severity = "high"
            elif ratio >= 20:
                severity = "medium"
            else:
                severity = "info"
            if severity != "info":
                findings.append(
                    Finding(
                        code="poor_query_targeting",
                        severity=severity,  # type: ignore[arg-type]
                        message="The query examines many more documents than it returns.",
                        evidence={
                            "total_docs_examined": metrics.total_docs_examined,
                            "n_returned": metrics.n_returned,
                            "ratio": ratio,
                        },
                    )
                )

        if metrics.execution_time_millis is not None and metrics.execution_time_millis >= 1000:
            findings.append(
                Finding(
                    code="slow_execution",
                    severity="high",
                    message="The query execution time is above 1 second.",
                    evidence={"execution_time_millis": metrics.execution_time_millis},
                )
            )
        elif metrics.execution_time_millis is not None and metrics.execution_time_millis >= 200:
            findings.append(
                Finding(
                    code="moderate_latency",
                    severity="medium",
                    message="The query execution time is moderately high.",
                    evidence={"execution_time_millis": metrics.execution_time_millis},
                )
            )

        if candidate_index and not existing_index_covers_candidate(existing_indexes, candidate_index):
            findings.append(
                Finding(
                    code="missing_candidate_index",
                    severity="medium" if not metrics.has_collection_scan else "high",
                    message="No existing index appears to cover the candidate compound index shape.",
                    evidence={"candidate_index": candidate_index},
                )
            )

        if not findings:
            findings.append(
                Finding(
                    code="no_major_issue_detected",
                    severity="info",
                    message="No major query-plan issue was detected from the available explain output.",
                    evidence={"winning_plan_stage": metrics.winning_plan_stage, "stages": metrics.stages},
                )
            )

        return findings

    def _build_recommendations(
        self,
        metrics: ExplainMetrics,
        request: QueryAnalysisRequest,
        findings: list[Finding],
        candidate_index: dict[str, int] | None,
        existing_indexes: list[dict[str, Any]],
    ) -> list[Recommendation]:
        recommendations: list[Recommendation] = []
        finding_codes = {finding.code for finding in findings}

        if candidate_index and not existing_index_covers_candidate(existing_indexes, candidate_index):
            recommendations.append(
                Recommendation(
                    type="create_index",
                    title="Create a compound index for this query shape",
                    severity="high" if "collection_scan" in finding_codes else "medium",
                    command=create_index_command(request.collection, candidate_index),
                    details={"index": candidate_index},
                    reason=(
                        "The query filters and/or sorts on fields that are not covered by an existing "
                        "compound index. The proposed index follows the common equality, sort, range pattern."
                    ),
                    risk="Additional indexes consume storage and add write overhead. Test before production use.",
                    validation=(
                        "Run explain again after creating the index. Confirm IXSCAN is used and "
                        "totalDocsExamined drops significantly."
                    ),
                    requires_approval=True,
                )
            )

        if metrics.has_sort_stage and request.sort:
            recommendations.append(
                Recommendation(
                    type="review_sort_index",
                    title="Ensure the sort is supported by an index",
                    severity="medium",
                    details={"sort": request.sort},
                    reason="A blocking SORT stage can become expensive when many documents must be sorted.",
                    risk="Adding an index may increase write cost; changing sort behavior may affect API output.",
                    validation="Confirm the SORT stage disappears or becomes less expensive in explain output.",
                    requires_approval=False,
                )
            )

        if request.projection is None and request.operation == "find":
            recommendations.append(
                Recommendation(
                    type="add_projection",
                    title="Return only fields the application needs",
                    severity="low",
                    reason=(
                        "A projection can reduce network transfer and memory pressure when documents are large."
                    ),
                    validation="Compare response size and latency before and after adding projection.",
                    requires_approval=False,
                )
            )

        if request.limit is None or request.limit == 0:
            recommendations.append(
                Recommendation(
                    type="add_limit_or_pagination",
                    title="Add pagination or a bounded limit",
                    severity="medium",
                    reason="Unbounded reads can return large result sets and amplify latency under load.",
                    validation="Verify application behavior remains correct with pagination.",
                    requires_approval=False,
                )
            )

        if not recommendations:
            recommendations.append(
                Recommendation(
                    type="monitor",
                    title="Monitor this query shape over time",
                    severity="info",
                    reason="The available explain output does not indicate a major optimization opportunity.",
                    validation="Track execution time, docs examined, keys examined, and returned documents over time.",
                    requires_approval=False,
                )
            )

        return recommendations

    def _summary(self, severity: str, findings: list[Finding]) -> str:
        if severity in {"critical", "high"}:
            primary = findings[0].message if findings else "A high severity query issue was detected."
            return f"Query analysis found a high-priority optimization issue: {primary}"
        if severity == "medium":
            return "Query analysis found optimization opportunities worth reviewing."
        return "Query analysis did not find a major issue from the available explain output."

    async def _store_analysis(
        self,
        request: QueryAnalysisRequest,
        response: QueryAnalysisResponse,
        explain: dict[str, Any],
    ) -> None:
        now = datetime.now(UTC)
        internal_db = self.mongo.internal_db()
        await internal_db["query_analyses"].insert_one(
            {
                "query_hash": response.query_hash,
                "database": request.database,
                "collection": request.collection,
                "operation": request.operation,
                "request": request.model_dump(),
                "response": response.model_dump(),
                "explain": explain,
                "created_at": now,
            }
        )
        await self.audit.log(
            "query_analyzed",
            payload={
                "query_hash": response.query_hash,
                "database": request.database,
                "collection": request.collection,
                "severity": response.severity,
            },
        )
