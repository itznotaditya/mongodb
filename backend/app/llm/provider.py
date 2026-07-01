from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any

from app.core.config import Settings


class LLMProvider(ABC):
    @abstractmethod
    async def generate_text(self, prompt: str, context: dict[str, Any] | None = None) -> str:
        raise NotImplementedError


class NoopLLMProvider(LLMProvider):
    async def generate_text(self, prompt: str, context: dict[str, Any] | None = None) -> str:
        return "LLM provider is disabled. Deterministic recommendations are still available."


def build_llm_provider(settings: Settings) -> LLMProvider:
    if settings.llm_provider == "gemini":
        from app.llm.gemini_provider import GeminiProvider

        return GeminiProvider(settings)
    if settings.llm_provider == "azure_openai":
        from app.llm.azure_openai_provider import AzureOpenAIProvider

        return AzureOpenAIProvider(settings)
    return NoopLLMProvider()
