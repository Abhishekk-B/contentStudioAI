import logging
import time

from google import genai
from google.genai import types
from google.genai.errors import APIError
from pydantic import ValidationError

from app.config import settings
from app.schemas.content import (
    ContentGenerationRequest,
    GeneratedPost,
)

logger = logging.getLogger(__name__)


class AIServiceError(RuntimeError):
    """Structured AI error carrying an appropriate HTTP status code."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.status_code = status_code


class GeminiService:

    def __init__(self):
        if not settings.GEMINI_API_KEY:
            raise ValueError(
                "GEMINI_API_KEY is missing. "
                "Configure it in your .env file."
            )

        timeout_ms = max(10, settings.AI_REQUEST_TIMEOUT_SECONDS) * 1000

        # Disable silent SDK multi-retries so busy/rate-limited models fail fast
        # and immediately roll over to the next fallback model.
        self.client = genai.Client(
            api_key=settings.GEMINI_API_KEY,
            http_options=types.HttpOptions(
                timeout=timeout_ms,
                retry_options=types.HttpRetryOptions(attempts=1),
            ),
        )

        self.model = settings.GEMINI_MODEL
        self.fallback_models = [
            item.strip()
            for item in settings.GEMINI_FALLBACK_MODELS.split(",")
            if item.strip()
        ]

    def _get_candidate_models(self) -> list[str]:
        candidates: list[str] = []
        for model_name in [self.model, *self.fallback_models]:
            if model_name and model_name not in candidates:
                candidates.append(model_name)
        return candidates

    @staticmethod
    def _is_retryable_with_fallback(error: Exception) -> bool:
        message = str(error).upper()
        if isinstance(error, APIError):
            if getattr(error, "code", None) in (404, 408, 429, 500, 502, 503, 504):
                return True
        retry_tokens = (
            "429",
            "503",
            "504",
            "404",
            "RESOURCE_EXHAUSTED",
            "QUOTA",
            "RATE LIMIT",
            "UNAVAILABLE",
            "OVERLOADED",
            "BUSY",
            "DEADLINE",
            "TIMEOUT",
            "TIMED OUT",
            "NOT FOUND",
        )
        return any(token in message for token in retry_tokens)

    @staticmethod
    def _classify_error(error: Exception) -> tuple[int, str]:
        msg = str(error)
        upper = msg.upper()

        if "429" in upper or "RESOURCE_EXHAUSTED" in upper or "QUOTA" in upper or "RATE LIMIT" in upper:
            return (
                429,
                "Gemini API rate limit or daily quota reached on the free tier. "
                "Please wait a minute, switch to OpenAI, or enable billing in Google AI Studio.",
            )
        if "503" in upper or "UNAVAILABLE" in upper or "OVERLOADED" in upper or "BUSY" in upper:
            return (
                503,
                "Gemini models are temporarily busy or overloaded. "
                "Please try again in a moment or switch to OpenAI.",
            )
        if "TIMEOUT" in upper or "TIMED OUT" in upper or "DEADLINE" in upper:
            return (
                504,
                "Gemini took too long to respond and timed out. "
                "Please retry or switch to OpenAI.",
            )
        return (502, f"Gemini generation failed: {msg}")

    def generate_instagram_content(
        self,
        request: ContentGenerationRequest,
    ) -> GeneratedPost:

        system_prompt = """
        You are an expert Instagram technology content strategist.

        Create accurate, engaging and educational Instagram
        carousel content.

        Focus on Python, AI, GenAI, LLMs, backend development
        and programming.

        Rules:
        1. Use simple language for the target audience.
        2. Explain technical concepts accurately.
        3. Avoid unsupported statistics and fabricated facts.
        4. Give every slide one main educational idea.
        5. Avoid repetitive content.
        6. Write engaging captions.
        7. Generate relevant hashtags.
        8. Follow the requested output schema.
        """

        user_prompt = f"""
        Create an Instagram carousel.

        Niche: {request.niche}
        Topic: {request.topic or "Choose a useful evergreen topic"}
        Audience: {request.audience}
        Post type: {request.post_type}
        Number of slides: {request.slide_count}
        Language: {request.language}
        Tone: {request.tone}

        Requirements:
        - Create an engaging title.
        - Write a strong opening hook.
        - Generate exactly the requested number of slides ({request.slide_count}).
        - Include a heading and concise content per slide.
        - Include visual directions for every slide.
        - Write an engaging Instagram caption.
        - Generate 8 to 12 relevant hashtags.
        - Include a call to action.
        - Suggest a consistent visual style.
        """

        candidates = self._get_candidate_models()
        last_error: Exception | None = None

        for idx, model_name in enumerate(candidates):
            started = time.perf_counter()
            try:
                logger.info(
                    "Calling Gemini model '%s' (%d/%d)...",
                    model_name,
                    idx + 1,
                    len(candidates),
                )

                response = self.client.models.generate_content(
                    model=model_name,
                    contents=[system_prompt, user_prompt],
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        response_schema=GeneratedPost,
                        temperature=0.7,
                    ),
                )

                elapsed = time.perf_counter() - started
                logger.info(
                    "Gemini model '%s' responded in %.2fs",
                    model_name,
                    elapsed,
                )

                if not response.text:
                    raise AIServiceError(
                        "Gemini returned an empty response.",
                        status_code=502,
                    )

                generated_content = GeneratedPost.model_validate_json(
                    response.text
                )

                if len(generated_content.slides) != request.slide_count:
                    raise AIServiceError(
                        f"Gemini returned {len(generated_content.slides)} slides "
                        f"instead of {request.slide_count}.",
                        status_code=502,
                    )

                return generated_content

            except ValidationError as error:
                logger.warning(
                    "Gemini model '%s' returned invalid schema after %.2fs: %s",
                    model_name,
                    time.perf_counter() - started,
                    error,
                )
                last_error = error
                # Do not loop endlessly on bad schema; try next model once
                continue

            except AIServiceError as error:
                last_error = error
                logger.warning(
                    "Gemini model '%s' issue after %.2fs: %s",
                    model_name,
                    time.perf_counter() - started,
                    error,
                )
                continue

            except Exception as error:
                elapsed = time.perf_counter() - started
                last_error = error
                if self._is_retryable_with_fallback(error) and idx < len(candidates) - 1:
                    logger.warning(
                        "Gemini model '%s' failed after %.2fs (%s). Trying fallback model '%s'...",
                        model_name,
                        elapsed,
                        error,
                        candidates[idx + 1],
                    )
                    continue

                logger.error(
                    "Gemini model '%s' failed after %.2fs: %s",
                    model_name,
                    elapsed,
                    error,
                )
                status_code, friendly_msg = self._classify_error(error)
                raise AIServiceError(friendly_msg, status_code=status_code) from error

        # All candidates exhausted
        if isinstance(last_error, AIServiceError):
            raise last_error
        if isinstance(last_error, ValidationError):
            raise AIServiceError(
                "Gemini returned content that failed schema validation.",
                status_code=502,
            ) from last_error

        status_code, friendly_msg = self._classify_error(last_error or RuntimeError("Unknown Gemini error"))
        raise AIServiceError(friendly_msg, status_code=status_code) from last_error
