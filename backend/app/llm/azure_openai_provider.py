from __future__ import annotations

from typing import Any

from app.core.config import Settings
from app.llm.provider import LLMProvider


class AzureOpenAIProvider(LLMProvider):
    """Azure OpenAI provider placeholder.

    The app calls this provider through the same interface as Gemini. Azure OpenAI
    needs an endpoint, API key, API version, and deployment name.
    """

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._client: Any | None = None

    def _get_client(self) -> Any:
        if self._client is not None:
            return self._client
        if not self.settings.azure_openai_endpoint:
            raise RuntimeError("AZURE_OPENAI_ENDPOINT is required.")
        if not self.settings.azure_openai_api_key_value:
            raise RuntimeError("AZURE_OPENAI_API_KEY is required.")
        if not self.settings.azure_openai_deployment:
            raise RuntimeError("AZURE_OPENAI_DEPLOYMENT is required.")

        from openai import AsyncAzureOpenAI

        self._client = AsyncAzureOpenAI(
            azure_endpoint=self.settings.azure_openai_endpoint,
            api_key=self.settings.azure_openai_api_key_value,
            api_version=self.settings.azure_openai_api_version,
        )
        return self._client

    async def generate_text(self, prompt: str, context: dict[str, Any] | None = None) -> str:
        client = self._get_client()
        completion = await client.chat.completions.create(
            model=self.settings.azure_openai_deployment,
            messages=[
                {
                    "role": "system",
                    "content": "You are an expert MongoDB Atlas DBA assistant. Use only supplied facts.",
                },
                {"role": "user", "content": prompt},
            ],
            temperature=self.settings.llm_temperature,
        )
        return completion.choices[0].message.content or ""
