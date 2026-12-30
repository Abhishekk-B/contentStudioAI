"""
Reusable AI Reel Prompt generation & persistence service.

- Reuses the existing AIProvider factory (OpenAI / Gemini) with structured
  Pydantic output validation, timeouts, and Gemini fallback models.
- Never generates actual videos or touches FFmpeg / video APIs.
- Keeps business logic cleanly outside FastAPI route handlers.
"""

import logging
import time
from datetime import datetime, timezone
from typing import Any

from google.genai import types
from openai import OpenAIError
from pydantic import ValidationError
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.config import settings
from app.models.generated_post import GeneratedPost as GeneratedPostModel
from app.models.niche import Topic as TopicModel, TopicStatus
from app.models.reel_prompt import ReelPrompt as ReelPromptModel
from app.schemas.reel_prompt import (
    ReelPromptResponse,
    ReelPromptStructuredOutput,
)
from app.services.ai_provider import AIProvider
from app.services.gemini_service import AIServiceError, GeminiService

logger = logging.getLogger(__name__)


def build_reel_prompt_messages(
    *,
    topic: str,
    niche: str,
    audience: str,
    tone: str,
    duration: int,
    visual_style: str,
    language: str,
    aspect_ratio: str,
    carousel_context: dict[str, Any] | None = None,
    variation_note: str | None = None,
) -> tuple[str, str]:
    """
    Construct a rich system + user prompt instructing OpenAI/Gemini to craft
    a production-ready text prompt for external AI video-generation tools.
    """
    system_prompt = (
        "You are an expert short-form video director and prompt engineer "
        "specializing in high-retention Instagram Reels and educational tech videos. "
        "Your job is to write ONE complete, copy-paste-ready prompt designed for an "
        "external AI video-generation tool (do NOT generate video yourself and do NOT "
        "mention internal APIs). "
        "Always write crisp, actionable visual, camera, audio, pacing, and negative "
        "directions. "
        "When the topic is technical, programming, software, AI, or developer-focused, "
        "you MUST explicitly instruct the video-generation tool NOT to invent, modify, "
        "or distort programming code — keep screens softly blurred or clean and leave "
        "open negative space for accurate code-card overlays during editing."
    )

    context_block = ""
    if carousel_context:
        slides = carousel_context.get("slides") or []
        slide_lines = []
        for idx, slide in enumerate(slides):
            s_num = slide.get("slide_number", idx + 1)
            heading = slide.get("heading", "")
            content = slide.get("content", "")
            visual = slide.get("visual_direction", "")
            slide_lines.append(
                f"  - Slide {s_num}: {heading} | Key idea: {content} | Visual note: {visual}"
            )
        slides_text = "\n".join(slide_lines) or "  - (No slide text provided)"
        hashtags_text = ", ".join(carousel_context.get("hashtags") or [])

        context_block = f"""
SOURCE CAROUSEL CONTEXT (convert these core insights into a COMPLEMENTARY short video — DO NOT repeat the slides word-for-word!):
- Carousel Title: {carousel_context.get("title", "")}
- Topic: {carousel_context.get("topic", topic)}
- Niche: {carousel_context.get("niche", niche)}
- Target Audience: {carousel_context.get("audience", audience)}
- Hook: {carousel_context.get("hook", "")}
- Slides:
{slides_text}
- Caption summary: {carousel_context.get("caption", "")}
- Call to Action: {carousel_context.get("call_to_action", "")}
- Hashtags: {hashtags_text}

IMPORTANT ADAPTATION RULE:
Transform the carousel's key lesson into a dynamic, visual-first {duration}-second video concept with a fresh pacing arc, visual metaphors, and spoken hook — complementing the carousel rather than reading it verbatim.
"""

    variation_block = (
        f"\nAdditional creative direction / variation requested:\n{variation_note.strip()}\n"
        if variation_note and variation_note.strip()
        else ""
    )

    user_prompt = f"""
Write a complete, detailed, copy-paste-ready AI video-generation prompt inside the `prompt` field.

TARGET PARAMETERS:
- Topic: {topic}
- Niche: {niche}
- Target Audience: {audience}
- Tone: {tone}
- Total Duration: {duration} seconds (scene timestamps MUST cover 0s to {duration}s exactly)
- Visual Style: {visual_style}
- Voiceover & On-Screen Language: {language}
- Aspect Ratio: {aspect_ratio}
{context_block}{variation_block}
REQUIRED SECTIONS inside the generated `prompt` text (use clear headings and concise, concrete instructions):
1. Video Concept & Objective
2. Topic, Audience & Opening Hook (first 3 seconds)
3. Duration, Aspect Ratio & Visual Style / Atmosphere (lighting, palette, mood)
4. Scene-by-Scene Breakdown with Exact Timestamps (from 0s to {duration}s). For EVERY scene include:
   - Timestamp range
   - Visual description
   - Camera angle & movement
   - Transition / animation instruction
   - Voiceover / dialogue (written naturally in {language})
   - On-screen text / subtitles (minimal, readable, in {language})
5. Background Music & Sound-Effect Direction
6. Closing Call to Action (CTA)
7. Technical Requirements (resolution, aspect ratio {aspect_ratio}, smooth pacing, safe margins for vertical/social UI, readable minimal text, consistent lighting & visual continuity)
8. Negative Instructions (explicitly avoid poor quality, watermarks, random brand logos, distorted/garbled text, flickers, and visual inconsistencies; AND for technical/coding topics explicitly instruct: do NOT generate fake, invented, modified, or distorted programming code — leave clean space for accurate code-card overlays in editing).

Set `topic` to a concise title for this Reel prompt (max 120 characters).
"""

    return system_prompt, user_prompt


def generate_reel_prompt_content(
    *,
    topic: str,
    niche: str,
    audience: str,
    tone: str,
    duration: int,
    visual_style: str,
    language: str,
    aspect_ratio: str,
    provider_name: str | None = None,
    carousel_context: dict[str, Any] | None = None,
    variation_note: str | None = None,
) -> tuple[ReelPromptStructuredOutput, str]:
    """
    Generate structured Reel Prompt content using the existing AIProvider factory
    (Gemini with fallback models, or OpenAI).
    Returns (validated_output, actual_provider_used).
    """
    resolved_provider = (provider_name or settings.DEFAULT_AI_PROVIDER).lower()
    ai_service = AIProvider.get_provider(resolved_provider)

    system_prompt, user_prompt = build_reel_prompt_messages(
        topic=topic,
        niche=niche,
        audience=audience,
        tone=tone,
        duration=duration,
        visual_style=visual_style,
        language=language,
        aspect_ratio=aspect_ratio,
        carousel_context=carousel_context,
        variation_note=variation_note,
    )

    if isinstance(ai_service, GeminiService):
        candidates = ai_service._get_candidate_models()
        last_error: Exception | None = None

        for idx, model_name in enumerate(candidates):
            started = time.perf_counter()
            try:
                logger.info(
                    "Generating %ds Reel prompt for '%s' via Gemini model '%s' (%d/%d)",
                    duration,
                    topic,
                    model_name,
                    idx + 1,
                    len(candidates),
                )
                response = ai_service.client.models.generate_content(
                    model=model_name,
                    contents=[system_prompt, user_prompt],
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        response_schema=ReelPromptStructuredOutput,
                        temperature=0.75,
                    ),
                )
                logger.info(
                    "Gemini Reel prompt model '%s' responded in %.2fs",
                    model_name,
                    time.perf_counter() - started,
                )
                if not response.text:
                    raise AIServiceError(
                        "Gemini returned an empty Reel prompt response.",
                        status_code=502,
                    )
                parsed = ReelPromptStructuredOutput.model_validate_json(response.text)
                return parsed, resolved_provider

            except ValidationError as error:
                logger.warning(
                    "Gemini Reel prompt model '%s' returned invalid schema: %s",
                    model_name,
                    error,
                )
                last_error = error
                continue

            except AIServiceError as error:
                last_error = error
                continue

            except Exception as error:
                last_error = error
                if ai_service._is_retryable_with_fallback(error) and idx < len(candidates) - 1:
                    logger.warning(
                        "Gemini Reel prompt model '%s' failed (%s). Falling back to '%s'...",
                        model_name,
                        error,
                        candidates[idx + 1],
                    )
                    continue
                code, msg = ai_service._classify_error(error)
                raise AIServiceError(msg, status_code=code) from error

        if isinstance(last_error, AIServiceError):
            raise last_error
        if isinstance(last_error, ValidationError):
            raise AIServiceError(
                "Gemini returned a Reel prompt that failed schema validation.",
                status_code=502,
            ) from last_error
        code, msg = ai_service._classify_error(
            last_error or RuntimeError("Reel prompt generation failed.")
        )
        raise AIServiceError(msg, status_code=code) from last_error

    # OpenAI (LLMService)
    started = time.perf_counter()
    try:
        logger.info(
            "Generating %ds Reel prompt for '%s' via OpenAI '%s'",
            duration,
            topic,
            ai_service.model,
        )
        response = ai_service.client.responses.parse(
            model=ai_service.model,
            input=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            text_format=ReelPromptStructuredOutput,
        )
        logger.info(
            "OpenAI Reel prompt responded in %.2fs",
            time.perf_counter() - started,
        )
        if response.status != "completed" or response.output_parsed is None:
            raise AIServiceError(
                "OpenAI did not return a valid structured Reel prompt.",
                status_code=502,
            )
        return response.output_parsed, resolved_provider

    except OpenAIError as error:
        raise AIServiceError(
            f"OpenAI Reel prompt generation failed: {error}",
            status_code=502,
        ) from error


def save_reel_prompt(
    db: Session,
    *,
    topic: str,
    prompt_text: str,
    duration: int,
    visual_style: str,
    language: str,
    aspect_ratio: str,
    provider_used: str,
    original_post_id: int | None = None,
) -> ReelPromptModel:
    """Persist a ReelPrompt record in PostgreSQL."""
    record = ReelPromptModel(
        original_post_id=original_post_id,
        topic=(topic or "Untitled Reel Prompt").strip()[:255],
        prompt=prompt_text.strip(),
        duration=int(duration),
        visual_style=visual_style[:50],
        language=language[:50],
        aspect_ratio=aspect_ratio[:20],
        provider_used=provider_used[:30].lower(),
    )
    try:
        db.add(record)
        db.commit()
        db.refresh(record)
        logger.info(
            "ReelPrompt saved. ID: %s (original_post_id=%s, provider=%s)",
            record.id,
            record.original_post_id,
            record.provider_used,
        )
        return record
    except SQLAlchemyError:
        db.rollback()
        logger.exception("Database error while saving ReelPrompt")
        raise


def post_to_carousel_context(post: GeneratedPostModel) -> dict[str, Any]:
    """Extract clean carousel context dictionary from a saved GeneratedPost row."""
    return {
        "id": post.id,
        "topic": post.topic,
        "title": post.title,
        "hook": post.hook,
        "slides": list(post.slides or []),
        "caption": post.caption,
        "hashtags": list(post.hashtags or []),
        "call_to_action": post.call_to_action,
        "image_style": post.image_style,
        "niche": post.niche,
        "audience": post.audience,
    }


def generate_and_save_reel_prompt(
    db: Session,
    *,
    topic: str,
    niche: str,
    audience: str,
    tone: str,
    duration: int,
    visual_style: str,
    language: str,
    aspect_ratio: str,
    provider_name: str | None = None,
    original_post: GeneratedPostModel | None = None,
    variation_note: str | None = None,
) -> ReelPromptModel:
    """Reusable end-to-end helper: generate Reel Prompt via AI and save to DB."""
    context = post_to_carousel_context(original_post) if original_post else None
    parsed, actual_provider = generate_reel_prompt_content(
        topic=topic,
        niche=niche,
        audience=audience,
        tone=tone,
        duration=duration,
        visual_style=visual_style,
        language=language,
        aspect_ratio=aspect_ratio,
        provider_name=provider_name,
        carousel_context=context,
        variation_note=variation_note,
    )
    return save_reel_prompt(
        db,
        topic=parsed.topic or topic,
        prompt_text=parsed.prompt,
        duration=duration,
        visual_style=visual_style,
        language=language,
        aspect_ratio=aspect_ratio,
        provider_used=actual_provider,
        original_post_id=original_post.id if original_post else None,
    )


def mark_topic_used_safely(
    db: Session,
    topic_obj: TopicModel | None,
    *,
    generated_post_id: int | None = None,
) -> bool:
    """Mark a Profile bank topic as used only after an output is saved."""
    if topic_obj is None:
        return False
    try:
        topic_obj.status = TopicStatus.USED.value
        if generated_post_id is not None:
            topic_obj.generated_post_id = generated_post_id
        topic_obj.used_at = datetime.now(timezone.utc)
        db.commit()
        logger.info(
            "Topic #%s marked as 'used' (post_id=%s)",
            topic_obj.id,
            generated_post_id,
        )
        return True
    except SQLAlchemyError:
        db.rollback()
        logger.exception("Failed to mark topic #%s as used", topic_obj.id)
        return False


def serialize_reel_prompt(
    record: ReelPromptModel,
    *,
    original_post_title: str | None = None,
) -> ReelPromptResponse:
    """Attach optional linked carousel title cleanly for API responses."""
    title = original_post_title
    if title is None and record.original_post is not None:
        title = record.original_post.title
    return ReelPromptResponse(
        id=record.id,
        original_post_id=record.original_post_id,
        original_post_title=title,
        topic=record.topic,
        prompt=record.prompt,
        duration=record.duration,
        visual_style=record.visual_style,
        language=record.language,
        aspect_ratio=record.aspect_ratio,
        provider_used=record.provider_used,
        created_at=record.created_at,
        updated_at=record.updated_at,
    )
