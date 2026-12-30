"""
Modular AI image generation provider layer.

Separates image generation logic from FastAPI routers so additional providers
(OpenAI, Gemini, Flux, etc.) can be swapped without changing API contracts or UI.
"""

import base64
import logging
import time
from abc import ABC, abstractmethod

from google import genai
from google.genai import types
from google.genai.errors import APIError
from openai import OpenAI, OpenAIError

from app.config import settings
from app.services.gemini_service import AIServiceError

logger = logging.getLogger(__name__)

# Map Instagram aspect ratios to OpenAI GPT-Image supported sizes
OPENAI_SIZE_MAP = {
    "1:1": "1024x1024",
    "4:5": "1024x1536",
    "9:16": "1024x1536",
}

STYLE_PROMPT_MODIFIERS = {
    "Minimalist": "clean minimalist composition, generous negative space, subtle geometric balance, calm modern palette",
    "Modern technology": "sleek modern technology aesthetic, subtle neon accents, crisp depth, dark studio atmosphere",
    "Futuristic": "futuristic sci-fi visual language, glowing ambient light, holographic depth, sleek surfaces",
    "Editorial": "refined editorial magazine art direction, sophisticated lighting, thoughtful composition, textured polish",
    "3D illustration": "stylized high-craft 3D render, soft studio global illumination, smooth matte materials, clean depth of field",
    "Flat illustration": "crisp modern flat vector-style illustration, balanced shapes, cohesive color palette, contemporary SaaS aesthetic",
    "Gradient": "rich smooth mesh gradient abstract background, luminous color transitions, subtle grain texture, modern studio feel",
    "Photorealistic": "photorealistic studio photography, natural lens depth of field, high dynamic range lighting, ultra crisp detail",
    "Professional infographic": "clean structured visual metaphor background, subtle grid lines, clear focal zones for overlaid educational diagrams",
}


def build_image_prompt(base_prompt: str, style: str) -> str:
    """
    Combine user/slide visual direction with a curated style modifier.
    Explicitly discourages text inside images so Pillow handles crisp typography later.
    """
    modifier = STYLE_PROMPT_MODIFIERS.get(
        style,
        f"{style} visual style, cohesive polished design",
    )
    return (
        f"{base_prompt.strip()}. "
        f"Art direction: {modifier}. "
        "Important: Do NOT include any text, letters, words, numbers, captions, logos, or watermarks inside the image. "
        "Leave clean balanced visual space suitable as an Instagram carousel background asset."
    )


class BaseImageProvider(ABC):

    provider_name: str

    @abstractmethod
    def generate_image(
        self,
        prompt: str,
        style: str,
        aspect_ratio: str,
    ) -> tuple[bytes, str]:
        """Generate an image and return (raw_image_bytes, model_used)."""


class OpenAIImageService(BaseImageProvider):

    provider_name = "openai"

    def __init__(self):
        if not settings.OPENAI_API_KEY:
            raise ValueError(
                "OPENAI_API_KEY is missing. Configure it in your .env file."
            )

        self.client = OpenAI(
            api_key=settings.OPENAI_API_KEY,
            timeout=settings.IMAGE_REQUEST_TIMEOUT_SECONDS,
            max_retries=1,
        )
        self.model = settings.OPENAI_IMAGE_MODEL
        self.fallback_models = [
            m.strip()
            for m in settings.OPENAI_IMAGE_FALLBACK_MODELS.split(",")
            if m.strip()
        ]

    def _candidates(self) -> list[str]:
        out: list[str] = []
        for name in [self.model, *self.fallback_models]:
            if name and name not in out:
                out.append(name)
        return out

    @staticmethod
    def _classify_error(error: Exception) -> tuple[int, str]:
        msg = str(error)
        upper = msg.upper()
        if "429" in upper or "RATE LIMIT" in upper or "QUOTA" in upper or "BILLING" in upper:
            return (
                429,
                "OpenAI image rate limit or quota reached. Please retry shortly or switch to Gemini.",
            )
        if "TIMEOUT" in upper or "TIMED OUT" in upper:
            return (
                504,
                "OpenAI image generation timed out. Please try again.",
            )
        if "503" in upper or "OVERLOADED" in upper or "UNAVAILABLE" in upper:
            return (
                503,
                "OpenAI image service is temporarily busy. Please try again shortly.",
            )
        return (502, f"OpenAI image generation failed: {msg}")

    def generate_image(
        self,
        prompt: str,
        style: str,
        aspect_ratio: str,
    ) -> tuple[bytes, str]:
        full_prompt = build_image_prompt(prompt, style)
        size = OPENAI_SIZE_MAP.get(aspect_ratio, "1024x1536")
        candidates = self._candidates()
        last_error: Exception | None = None

        for idx, model_name in enumerate(candidates):
            started = time.perf_counter()
            try:
                logger.info(
                    "Generating image via OpenAI model '%s' (%d/%d), size=%s",
                    model_name,
                    idx + 1,
                    len(candidates),
                    size,
                )
                response = self.client.images.generate(
                    model=model_name,
                    prompt=full_prompt,
                    size=size,
                    quality="medium",
                    n=1,
                )

                item = response.data[0] if response.data else None
                if not item or not getattr(item, "b64_json", None):
                    raise AIServiceError(
                        "OpenAI returned an empty image payload.",
                        status_code=502,
                    )

                image_bytes = base64.b64decode(item.b64_json)
                logger.info(
                    "OpenAI image '%s' succeeded in %.2fs",
                    model_name,
                    time.perf_counter() - started,
                )
                return image_bytes, model_name

            except AIServiceError as error:
                last_error = error
                continue
            except OpenAIError as error:
                last_error = error
                upper = str(error).upper()
                retryable = any(
                    tok in upper
                    for tok in ("404", "NOT FOUND", "429", "503", "OVERLOADED", "TIMEOUT")
                )
                if retryable and idx < len(candidates) - 1:
                    logger.warning(
                        "OpenAI image model '%s' failed (%s). Trying fallback '%s'...",
                        model_name,
                        error,
                        candidates[idx + 1],
                    )
                    continue
                code, msg = self._classify_error(error)
                raise AIServiceError(msg, status_code=code) from error

        code, msg = self._classify_error(last_error or RuntimeError("Unknown OpenAI image error"))
        raise AIServiceError(msg, status_code=code) from last_error


class GeminiImageService(BaseImageProvider):

    provider_name = "gemini"

    def __init__(self):
        if not settings.GEMINI_API_KEY:
            raise ValueError(
                "GEMINI_API_KEY is missing. Configure it in your .env file."
            )

        timeout_ms = max(15, settings.IMAGE_REQUEST_TIMEOUT_SECONDS) * 1000
        self.client = genai.Client(
            api_key=settings.GEMINI_API_KEY,
            http_options=types.HttpOptions(
                timeout=timeout_ms,
                retry_options=types.HttpRetryOptions(attempts=1),
            ),
        )
        self.model = settings.GEMINI_IMAGE_MODEL
        self.fallback_models = [
            m.strip()
            for m in settings.GEMINI_IMAGE_FALLBACK_MODELS.split(",")
            if m.strip()
        ]

    def _candidates(self) -> list[str]:
        out: list[str] = []
        for name in [self.model, *self.fallback_models]:
            if name and name not in out:
                out.append(name)
        return out

    @staticmethod
    def _is_retryable(error: Exception) -> bool:
        upper = str(error).upper()
        if isinstance(error, APIError) and getattr(error, "code", None) in (404, 408, 429, 500, 502, 503, 504):
            return True
        return any(
            tok in upper
            for tok in (
                "429", "503", "504", "404",
                "RESOURCE_EXHAUSTED", "QUOTA", "RATE LIMIT",
                "UNAVAILABLE", "OVERLOADED", "BUSY", "TIMEOUT",
                "TIMED OUT", "NOT FOUND",
            )
        )

    @staticmethod
    def _classify_error(error: Exception) -> tuple[int, str]:
        msg = str(error)
        upper = msg.upper()
        if "429" in upper or "RESOURCE_EXHAUSTED" in upper or "QUOTA" in upper or "RATE LIMIT" in upper:
            return (
                429,
                "Gemini image generation quota or rate limit reached on the free tier. "
                "Please wait a moment, switch to OpenAI, or enable billing in Google AI Studio.",
            )
        if "503" in upper or "UNAVAILABLE" in upper or "OVERLOADED" in upper or "BUSY" in upper:
            return (
                503,
                "Gemini image models are temporarily busy or overloaded. "
                "Please retry shortly or switch to OpenAI.",
            )
        if "TIMEOUT" in upper or "TIMED OUT" in upper or "DEADLINE" in upper:
            return (
                504,
                "Gemini image generation timed out. Please retry or switch to OpenAI.",
            )
        return (502, f"Gemini image generation failed: {msg}")

    @staticmethod
    def _extract_image_bytes(response) -> bytes | None:
        candidates = getattr(response, "candidates", None) or []
        for candidate in candidates:
            content = getattr(candidate, "content", None)
            parts = getattr(content, "parts", None) or []
            for part in parts:
                inline = getattr(part, "inline_data", None)
                if inline and getattr(inline, "data", None):
                    data = inline.data
                    if isinstance(data, str):
                        return base64.b64decode(data)
                    return bytes(data)
        return None

    def generate_image(
        self,
        prompt: str,
        style: str,
        aspect_ratio: str,
    ) -> tuple[bytes, str]:
        full_prompt = build_image_prompt(prompt, style)
        candidates = self._candidates()
        last_error: Exception | None = None

        for idx, model_name in enumerate(candidates):
            started = time.perf_counter()
            try:
                logger.info(
                    "Generating image via Gemini model '%s' (%d/%d), aspect_ratio=%s",
                    model_name,
                    idx + 1,
                    len(candidates),
                    aspect_ratio,
                )
                response = self.client.models.generate_content(
                    model=model_name,
                    contents=[full_prompt],
                    config=types.GenerateContentConfig(
                        response_modalities=["IMAGE"],
                        image_config=types.ImageConfig(aspect_ratio=aspect_ratio),
                    ),
                )

                image_bytes = self._extract_image_bytes(response)
                if not image_bytes:
                    raise AIServiceError(
                        f"Gemini model '{model_name}' did not return image data.",
                        status_code=502,
                    )

                logger.info(
                    "Gemini image '%s' succeeded in %.2fs",
                    model_name,
                    time.perf_counter() - started,
                )
                return image_bytes, model_name

            except AIServiceError as error:
                last_error = error
                logger.warning("Gemini image model '%s' empty payload: %s", model_name, error)
                continue
            except Exception as error:
                last_error = error
                if self._is_retryable(error) and idx < len(candidates) - 1:
                    logger.warning(
                        "Gemini image model '%s' failed after %.2fs (%s). Trying fallback '%s'...",
                        model_name,
                        time.perf_counter() - started,
                        error,
                        candidates[idx + 1],
                    )
                    continue
                code, msg = self._classify_error(error)
                raise AIServiceError(msg, status_code=code) from error

        code, msg = self._classify_error(last_error or RuntimeError("Unknown Gemini image error"))
        raise AIServiceError(msg, status_code=code) from last_error


class ImageProvider:

    @staticmethod
    def get_provider(provider_name: str | None = None) -> BaseImageProvider:
        provider = (provider_name or settings.DEFAULT_IMAGE_PROVIDER).lower()
        if provider == "openai":
            return OpenAIImageService()
        if provider == "gemini":
            return GeminiImageService()
        raise ValueError(f"Unsupported image provider: {provider}")
