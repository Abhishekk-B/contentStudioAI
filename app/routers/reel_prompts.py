import logging
import time
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, joinedload

from app.config import settings
from app.database import get_db
from app.models.generated_post import GeneratedPost as GeneratedPostModel
from app.models.niche import Topic as TopicModel
from app.models.reel_prompt import ReelPrompt as ReelPromptModel
from app.routers.content import save_generated_post
from app.schemas.content import ContentGenerationRequest
from app.schemas.post import GeneratedPostResponse
from app.schemas.reel_prompt import (
    GenerateBothRequest,
    GenerateBothResponse,
    ReelPromptGenerateRequest,
    ReelPromptResponse,
    ReelPromptUpdate,
)
from app.services.ai_provider import AIProvider
from app.services.gemini_service import AIServiceError
from app.services.reel_prompt_service import (
    generate_and_save_reel_prompt,
    mark_topic_used_safely,
    serialize_reel_prompt,
)

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/v1/reel-prompts",
    tags=["AI Reel Prompts"],
)


@router.post("/generate", response_model=ReelPromptResponse)
def generate_standalone_reel_prompt(
    request: ReelPromptGenerateRequest,
    db: Session = Depends(get_db),
):
    """
    Generate a standalone AI Reel Prompt (text-only prompt for external video tools)
    and save it to PostgreSQL. Never generates actual video.
    """
    selected_topic: TopicModel | None = None
    if request.topic_id is not None:
        selected_topic = (
            db.query(TopicModel)
            .filter(TopicModel.id == request.topic_id)
            .first()
        )
        if not selected_topic:
            raise HTTPException(
                status_code=404,
                detail=f"Selected topic #{request.topic_id} was not found.",
            )

    try:
        record = generate_and_save_reel_prompt(
            db,
            topic=request.topic,
            niche=request.niche,
            audience=request.audience,
            tone=request.tone,
            duration=request.duration,
            visual_style=request.visual_style,
            language=request.language,
            aspect_ratio=request.aspect_ratio,
            provider_name=request.provider,
            original_post=None,
            variation_note=request.variation_note,
        )
        # Consume Profile topic ONLY after prompt generation & DB save succeed
        mark_topic_used_safely(db, selected_topic, generated_post_id=None)
        return serialize_reel_prompt(record)

    except AIServiceError as error:
        raise HTTPException(status_code=error.status_code, detail=str(error))
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except RuntimeError as error:
        raise HTTPException(status_code=502, detail=str(error))
    except SQLAlchemyError:
        raise HTTPException(
            status_code=500,
            detail="Reel prompt generated but database saving failed.",
        )


@router.post("/generate-both", response_model=GenerateBothResponse)
def generate_both_carousel_and_reel_prompt(
    request: GenerateBothRequest,
    db: Session = Depends(get_db),
):
    """
    Combined workflow:
    1. Generate & save Instagram carousel using existing provider + DB save helper.
    2. Mark selected topic as used once carousel succeeds (at least one output saved).
    3. Use the saved carousel content as context to generate a complementary Reel Prompt.
    4. If Reel Prompt generation fails, preserve the saved carousel and return
       partial_success=True with reel_prompt_error so the UI can retry only the prompt.
    """
    selected_topic: TopicModel | None = None
    if request.topic_id is not None:
        selected_topic = (
            db.query(TopicModel)
            .filter(TopicModel.id == request.topic_id)
            .first()
        )
        if not selected_topic:
            raise HTTPException(
                status_code=404,
                detail=f"Selected topic #{request.topic_id} was not found.",
            )

    carousel_req = ContentGenerationRequest(
        niche=request.niche,
        topic=request.topic,
        topic_id=request.topic_id,
        audience=request.audience,
        post_type=request.post_type,
        slide_count=request.slide_count,
        language=request.language,
        tone=request.tone,
        provider=request.provider,
    )

    # Step 1: Generate carousel (stop whole workflow on failure)
    try:
        provider_name = (request.provider or settings.DEFAULT_AI_PROVIDER).lower()
        ai_service = AIProvider.get_provider(provider_name)
        gen_start = time.perf_counter()
        generated_content = ai_service.generate_instagram_content(carousel_req)
        logger.info(
            "Generate Both: carousel generated via '%s' in %.2fs",
            provider_name,
            time.perf_counter() - gen_start,
        )
        saved_post = save_generated_post(
            db=db,
            request=carousel_req,
            generated_content=generated_content,
            provider_name=provider_name,
        )
    except AIServiceError as error:
        raise HTTPException(status_code=error.status_code, detail=str(error))
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except RuntimeError as error:
        raise HTTPException(status_code=502, detail=str(error))
    except SQLAlchemyError:
        raise HTTPException(
            status_code=500,
            detail="Carousel generated but database saving failed.",
        )

    # Step 2: At least one requested output succeeded & saved -> consume topic now
    topic_marked_used = mark_topic_used_safely(
        db,
        selected_topic,
        generated_post_id=saved_post.id,
    )

    # Step 3: Generate complementary Reel Prompt using saved carousel content as context
    reel_prompt_response: ReelPromptResponse | None = None
    reel_prompt_error: str | None = None
    partial_success = False

    try:
        reel_provider = (request.reel_provider or request.provider or settings.DEFAULT_AI_PROVIDER).lower()
        reel_record = generate_and_save_reel_prompt(
            db,
            topic=saved_post.topic,
            niche=saved_post.niche,
            audience=saved_post.audience,
            tone=request.tone,
            duration=request.duration,
            visual_style=request.visual_style,
            language=request.reel_language,
            aspect_ratio=request.aspect_ratio,
            provider_name=reel_provider,
            original_post=saved_post,
        )
        reel_prompt_response = serialize_reel_prompt(
            reel_record,
            original_post_title=saved_post.title,
        )
    except (AIServiceError, ValueError, RuntimeError, SQLAlchemyError) as error:
        partial_success = True
        reel_prompt_error = str(error)
        logger.warning(
            "Generate Both partial success for post #%s: carousel saved, Reel prompt failed (%s)",
            saved_post.id,
            reel_prompt_error,
        )

    return GenerateBothResponse(
        post=GeneratedPostResponse.model_validate(saved_post),
        reel_prompt=reel_prompt_response,
        reel_prompt_error=reel_prompt_error,
        partial_success=partial_success,
        topic_marked_used=topic_marked_used,
    )


@router.get("/", response_model=list[ReelPromptResponse])
def list_reel_prompts(
    db: Session = Depends(get_db),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    original_post_id: int | None = Query(default=None, ge=1),
    search: str | None = None,
    visual_style: str | None = None,
    aspect_ratio: str | None = None,
    provider: str | None = None,
):
    """List saved Reel Prompts with optional filters and linked post title."""
    query = db.query(ReelPromptModel).options(joinedload(ReelPromptModel.original_post))

    if original_post_id is not None:
        query = query.filter(ReelPromptModel.original_post_id == original_post_id)
    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(
            ReelPromptModel.topic.ilike(pattern) | ReelPromptModel.prompt.ilike(pattern)
        )
    if visual_style:
        query = query.filter(ReelPromptModel.visual_style == visual_style)
    if aspect_ratio:
        query = query.filter(ReelPromptModel.aspect_ratio == aspect_ratio)
    if provider:
        query = query.filter(ReelPromptModel.provider_used == provider.lower())

    rows = (
        query.order_by(ReelPromptModel.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return [serialize_reel_prompt(row) for row in rows]


@router.get("/{prompt_id}", response_model=ReelPromptResponse)
def get_reel_prompt(prompt_id: int, db: Session = Depends(get_db)):
    record = (
        db.query(ReelPromptModel)
        .options(joinedload(ReelPromptModel.original_post))
        .filter(ReelPromptModel.id == prompt_id)
        .first()
    )
    if not record:
        raise HTTPException(
            status_code=404,
            detail=f"Reel prompt #{prompt_id} not found.",
        )
    return serialize_reel_prompt(record)


@router.patch("/{prompt_id}", response_model=ReelPromptResponse)
def update_reel_prompt(
    prompt_id: int,
    request: ReelPromptUpdate,
    db: Session = Depends(get_db),
):
    record = (
        db.query(ReelPromptModel)
        .options(joinedload(ReelPromptModel.original_post))
        .filter(ReelPromptModel.id == prompt_id)
        .first()
    )
    if not record:
        raise HTTPException(
            status_code=404,
            detail=f"Reel prompt #{prompt_id} not found.",
        )

    update_data = request.model_dump(exclude_unset=True, exclude_none=True)
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields provided for update.")

    for field, value in update_data.items():
        setattr(record, field, value)
    record.updated_at = datetime.now(timezone.utc)

    try:
        db.commit()
        db.refresh(record)
        return serialize_reel_prompt(record)
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to update Reel prompt.")


@router.delete("/{prompt_id}")
def delete_reel_prompt(prompt_id: int, db: Session = Depends(get_db)):
    record = (
        db.query(ReelPromptModel)
        .filter(ReelPromptModel.id == prompt_id)
        .first()
    )
    if not record:
        raise HTTPException(
            status_code=404,
            detail=f"Reel prompt #{prompt_id} not found.",
        )
    try:
        db.delete(record)
        db.commit()
        return {"message": "Reel prompt deleted successfully", "prompt_id": prompt_id}
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to delete Reel prompt.")
