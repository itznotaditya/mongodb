from __future__ import annotations

import asyncio
from typing import Any

from app.core.config import Settings
from app.llm.provider import LLMProvider


class GeminiProvider(LLMProvider):
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._client: Any | None = None

    def _get_client(self) -> Any:
        if self._client is not None:
            return self._client

        api_key = self.settings.gemini_api_key_value
        if not api_key:
            raise RuntimeError("GEMINI_API_KEY is required when LLM_PROVIDER=gemini.")

        from google import genai

        self._client = genai.Client(api_key=api_key)
        return self._client

    async def generate_text(self, prompt: str, context: dict[str, Any] | None = None) -> str:
        """Generate text with Gemini using Gemini defaults for output length/thinking.

        We intentionally do not set max_output_tokens or thinking_budget here.
        The query analyzer prompt tells Gemini how much detail is appropriate,
        while Gemini decides how much explanation is necessary from the supplied facts.
        """
        client = self._get_client()
        model = self.settings.gemini_model

        def _call() -> str:
            from google.genai import types

            response = client.models.generate_content(
                model=model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    temperature=self.settings.llm_temperature,
                ),
            )

            # Keep lightweight diagnostics during development. This helps distinguish
            # model truncation, safety blocks, and normal completion without changing output.
            try:
                candidate = response.candidates[0] if response.candidates else None
                finish_reason = getattr(candidate, "finish_reason", None)
                usage = getattr(response, "usage_metadata", None)
                print(f"[Gemini] finish_reason={finish_reason} usage={usage}")
            except Exception:
                pass

            return (getattr(response, "text", None) or "").strip()

        return await asyncio.to_thread(_call)
