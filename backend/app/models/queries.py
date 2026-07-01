from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field, model_validator


JsonObject = dict[str, Any]


class QueryAnalysisRequest(BaseModel):
    database: str = Field(..., description="Database name.")
    collection: str = Field(..., description="Collection name.")
    operation: Literal["find", "aggregate"] = "find"
    filter: JsonObject = Field(default_factory=dict, description="MongoDB find filter.")
    sort: dict[str, int] | None = Field(default=None, description="MongoDB sort document.")
    projection: JsonObject | None = Field(default=None, description="MongoDB projection document.")
    limit: int | None = Field(default=50, ge=0, le=10_000)
    skip: int | None = Field(default=None, ge=0)
    pipeline: list[JsonObject] | None = Field(
        default=None, description="Aggregation pipeline for operation='aggregate'."
    )
    use_llm: bool = True

    @model_validator(mode="after")
    def validate_operation_shape(self) -> "QueryAnalysisRequest":
        if self.operation == "aggregate" and self.pipeline is None:
            raise ValueError("pipeline is required when operation='aggregate'.")
        return self


class ExplainMetrics(BaseModel):
    execution_time_millis: int | None = None
    total_docs_examined: int | None = None
    total_keys_examined: int | None = None
    n_returned: int | None = None
    docs_examined_to_returned_ratio: float | None = None
    winning_plan_stage: str | None = None
    stages: list[str] = Field(default_factory=list)
    index_names: list[str] = Field(default_factory=list)
    has_collection_scan: bool = False
    has_index_scan: bool = False
    has_sort_stage: bool = False


class Finding(BaseModel):
    code: str
    severity: Literal["info", "low", "medium", "high", "critical"]
    message: str
    evidence: dict[str, Any] = Field(default_factory=dict)


class Recommendation(BaseModel):
    type: str
    title: str
    severity: Literal["info", "low", "medium", "high", "critical"] = "info"
    command: str | None = None
    details: dict[str, Any] = Field(default_factory=dict)
    reason: str
    risk: str | None = None
    validation: str | None = None
    requires_approval: bool = True


class QueryAnalysisResponse(BaseModel):
    query_hash: str
    database: str
    collection: str
    operation: str
    summary: str
    severity: Literal["info", "low", "medium", "high", "critical"]
    metrics: ExplainMetrics
    existing_indexes: list[dict[str, Any]]
    candidate_index: dict[str, int] | None = None
    findings: list[Finding]
    recommendations: list[Recommendation]
    llm_explanation: str | None = None
    raw_explain_included: bool = False
