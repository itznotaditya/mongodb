from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import get_query_optimizer_service
from app.core.auth import optional_dev_token
from app.models.queries import QueryAnalysisRequest, QueryAnalysisResponse
from app.services.query_optimizer import QueryOptimizerService

router = APIRouter(prefix="/queries", tags=["query advisor"], dependencies=[Depends(optional_dev_token)])


@router.post("/analyze", response_model=QueryAnalysisResponse)
async def analyze_query(
    request: QueryAnalysisRequest,
    service: QueryOptimizerService = Depends(get_query_optimizer_service),
) -> QueryAnalysisResponse:
    return await service.analyze(request)
