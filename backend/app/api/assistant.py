from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from app.api.deps import get_audit, get_llm
from app.core.audit import AuditLogger
from app.core.auth import optional_dev_token
from app.llm.provider import LLMProvider
from app.models.assistant import AssistantAskRequest, AssistantAskResponse

router = APIRouter(prefix="/assistant", tags=["assistant"], dependencies=[Depends(optional_dev_token)])


@router.post("/ask", response_model=AssistantAskResponse)
async def ask_assistant(
    payload: AssistantAskRequest,
    request: Request,
    llm: LLMProvider = Depends(get_llm),
    audit: AuditLogger = Depends(get_audit),
) -> AssistantAskResponse:
    prompt = (
        "You are the planning layer of an AI DBA Assistant for MongoDB Atlas. "
        "This endpoint is Phase 0 and has no autonomous tool routing yet. "
        "Answer using the user's supplied context only. If real database facts are needed, "
        "tell the user which endpoint/tool should be used next.\n\n"
        f"Question: {payload.question}\n"
        f"Context: {payload.context}"
    )
    answer = await llm.generate_text(prompt, payload.context)
    await audit.log("assistant_question_answered", {"question": payload.question})
    return AssistantAskResponse(
        answer=answer,
        used_tools=["llm.generate_text"],
        notes=["Phase 0 endpoint. Real tool routing will be added after query/inventory tools mature."],
    )
