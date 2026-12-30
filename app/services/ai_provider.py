
from app.config import settings

from app.services.llm_service import LLMService
from app.services.gemini_service import GeminiService


class AIProvider:

    @staticmethod
    def get_provider(provider_name: str | None = None):

        provider = (
            provider_name or settings.DEFAULT_AI_PROVIDER
        ).lower()

        if provider == "openai":
            return LLMService()

        elif provider == "gemini":
            return GeminiService()

        else:
            raise ValueError(
                f"Unsupported AI provider: {provider}"
            )
