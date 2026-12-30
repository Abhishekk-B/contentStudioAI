"""
AI Topic Batch Generator reusing the existing AIProvider clients
(OpenAI / Gemini) with fallback models, timeouts, and duplicate avoidance.
"""

import logging

from google.genai import types
from openai import OpenAIError
from pydantic import ValidationError

from app.schemas.niche import GeneratedTopicsList
from app.services.ai_provider import AIProvider
from app.services.gemini_service import AIServiceError, GeminiService

logger = logging.getLogger(__name__)


def _build_prompts(
    niche_name: str,
    niche_description: str | None,
    count: int,
    existing_topics: list[str],
) -> tuple[str, str]:
    system_prompt = (
        "You are an expert Instagram content strategist who creates fresh, "
        "specific, high-save carousel topic ideas. "
        "Every topic must be distinct, practical, and phrased like a compelling "
        "Instagram carousel title. Avoid vague or repetitive ideas."
    )

    exclusion_text = ""
    if existing_topics:
        sample = existing_topics[-80:]
        bullets = "\n".join(f"- {t}" for t in sample)
        exclusion_text = (
            "\n\nDO NOT repeat or closely overlap with any of these existing topics:\n"
            f"{bullets}"
        )

    desc_line = f"\nNiche context: {niche_description.strip()}" if niche_description else ""

    user_prompt = (
        f"Generate exactly {count} diverse, evergreen Instagram carousel topic ideas "
        f"for the niche: '{niche_name}'.{desc_line}\n"
        "Mix angles across: beginner guides, common mistakes, comparisons, step-by-step "
        "roadmaps, cheat sheets, myths vs facts, practical tips, and real-world use cases.\n"
        "Keep each topic concise (5 to 12 words). No numbering prefixes."
        f"{exclusion_text}"
    )

    return system_prompt, user_prompt


def generate_unique_topics(
    *,
    niche_name: str,
    niche_description: str | None,
    count: int,
    existing_topics: list[str],
    provider_name: str | None = None,
) -> list[str]:
    """
    Generate a batch of unique Instagram carousel topic strings using the
    configured existing AI provider service (Gemini or OpenAI).
    """
    ai_service = AIProvider.get_provider(provider_name)
    system_prompt, user_prompt = _build_prompts(
        niche_name=niche_name,
        niche_description=niche_description,
        count=count,
        existing_topics=existing_topics,
    )

    if isinstance(ai_service, GeminiService):
        candidates = ai_service._get_candidate_models()
        last_error: Exception | None = None

        for idx, model_name in enumerate(candidates):
            try:
                logger.info(
                    "Generating %d topics for '%s' via Gemini model '%s' (%d/%d)",
                    count,
                    niche_name,
                    model_name,
                    idx + 1,
                    len(candidates),
                )
                response = ai_service.client.models.generate_content(
                    model=model_name,
                    contents=[system_prompt, user_prompt],
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        response_schema=GeneratedTopicsList,
                        temperature=0.9,
                    ),
                )
                if not response.text:
                    raise AIServiceError("Gemini returned an empty topic list.", status_code=502)

                parsed = GeneratedTopicsList.model_validate_json(response.text)
                return parsed.topics

            except ValidationError as error:
                last_error = error
                continue
            except AIServiceError as error:
                last_error = error
                continue
            except Exception as error:
                last_error = error
                if ai_service._is_retryable_with_fallback(error) and idx < len(candidates) - 1:
                    logger.warning(
                        "Gemini topic model '%s' failed (%s). Falling back to '%s'...",
                        model_name,
                        error,
                        candidates[idx + 1],
                    )
                    continue
                code, msg = ai_service._classify_error(error)
                raise AIServiceError(msg, status_code=code) from error

        if isinstance(last_error, AIServiceError):
            raise last_error
        code, msg = ai_service._classify_error(last_error or RuntimeError("Topic generation failed"))
        raise AIServiceError(msg, status_code=code) from last_error

    # OpenAI (LLMService)
    try:
        logger.info("Generating %d topics for '%s' via OpenAI '%s'", count, niche_name, ai_service.model)
        response = ai_service.client.responses.parse(
            model=ai_service.model,
            input=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            text_format=GeneratedTopicsList,
        )
        if response.status != "completed" or response.output_parsed is None:
            raise AIServiceError("OpenAI did not return a valid topic list.", status_code=502)
        return response.output_parsed.topics
    except OpenAIError as error:
        raise AIServiceError(f"OpenAI topic generation failed: {error}", status_code=502) from error
