import logging
import time
from datetime import datetime, timezone

from fastapi import (
    APIRouter,
    HTTPException,
    Depends,
    Query
)

from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.config import settings
from app.database import get_db

from app.models.generated_post import (
    GeneratedPost as GeneratedPostModel,
    PostStatus
)
from app.models.niche import Topic as TopicModel, TopicStatus

from app.schemas.content import (
    ContentGenerationRequest,
    GeneratedPost
)

from pydantic import BaseModel, Field

from app.schemas.post import (
    GeneratedPostResponse,
    GeneratedPostUpdate,
    PostStatusUpdate
)
from app.schemas.reel_prompt import (
    ReelPromptFromPostRequest,
    ReelPromptResponse,
)
from app.services.reel_prompt_service import (
    generate_and_save_reel_prompt,
    serialize_reel_prompt,
)


class ImportPostRequest(BaseModel):

    post: GeneratedPost
    niche: str = Field(default="Technology", max_length=100)
    audience: str = Field(default="Beginner developers", max_length=255)
    provider_used: str = Field(default="manual", max_length=30)

from app.services.ai_provider import AIProvider
from app.services.gemini_service import AIServiceError

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/v1/content",
    tags=["AI Content Generation"]
)

# Allowed workflow transitions for the Instagram post lifecycle.
ALLOWED_STATUS_TRANSITIONS: dict[PostStatus, set[PostStatus]] = {
    PostStatus.DRAFT: {PostStatus.DRAFT, PostStatus.APPROVED},
    PostStatus.APPROVED: {
        PostStatus.DRAFT,
        PostStatus.APPROVED,
        PostStatus.SCHEDULED,
        PostStatus.PUBLISHED,
        PostStatus.FAILED,
    },
    PostStatus.SCHEDULED: {
        PostStatus.DRAFT,
        PostStatus.APPROVED,
        PostStatus.SCHEDULED,
        PostStatus.PUBLISHED,
        PostStatus.FAILED,
    },
    PostStatus.PUBLISHED: {PostStatus.PUBLISHED},
    PostStatus.FAILED: {
        PostStatus.DRAFT,
        PostStatus.APPROVED,
        PostStatus.SCHEDULED,
        PostStatus.FAILED,
    },
}


def save_generated_post(
    db: Session,
    request: ContentGenerationRequest,
    generated_content: GeneratedPost,
    provider_name: str
):
    """
    Save generated Instagram content into PostgreSQL as a draft.
    """

    try:

        post = GeneratedPostModel(
            topic=generated_content.topic,
            title=generated_content.title,
            hook=generated_content.hook,

            slides=[
                slide.model_dump()
                for slide in generated_content.slides
            ],

            caption=generated_content.caption,
            hashtags=generated_content.hashtags,
            call_to_action=generated_content.call_to_action,
            image_style=generated_content.image_style,

            provider_used=provider_name,
            niche=request.niche,
            audience=request.audience,
            status=PostStatus.DRAFT.value,
        )

        db.add(post)
        db.commit()
        db.refresh(post)

        logger.info(
            "Generated post saved successfully. ID: %s (status=%s)",
            post.id,
            post.status
        )

        return post

    except SQLAlchemyError:

        db.rollback()

        logger.exception(
            "Database error while saving generated post"
        )

        raise


@router.post(
    "/generate",
    response_model=GeneratedPostResponse
)
def generate_content(
    request: ContentGenerationRequest,
    db: Session = Depends(get_db)
):

    try:
        # Validate optional topic_id BEFORE calling AI (never mutate on failure)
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

        # Select only the provider specified in the request.
        ai_service = AIProvider.get_provider(
            request.provider
        )

        provider_name = (request.provider or settings.DEFAULT_AI_PROVIDER).lower()

        logger.info(
            "Generating content using provider: %s",
            provider_name
        )

        # Generate Instagram content.
        gen_start = time.perf_counter()
        generated_content = (
            ai_service.generate_instagram_content(
                request
            )
        )
        logger.info(
            "AI generation completed using '%s' in %.2fs",
            provider_name,
            time.perf_counter() - gen_start
        )

        # Save generated content as draft and return persisted record.
        save_start = time.perf_counter()
        saved_post = save_generated_post(
            db=db,
            request=request,
            generated_content=generated_content,
            provider_name=provider_name
        )
        logger.info(
            "Database save completed for post ID %s in %.2fs",
            saved_post.id,
            time.perf_counter() - save_start
        )

        # Mark the selected topic as USED only after post generation & DB save succeed
        if selected_topic is not None:
            try:
                selected_topic.status = TopicStatus.USED.value
                selected_topic.generated_post_id = saved_post.id
                selected_topic.used_at = datetime.now(timezone.utc)
                db.commit()
                logger.info(
                    "Topic #%s marked as 'used' for post #%s",
                    selected_topic.id,
                    saved_post.id,
                )
            except SQLAlchemyError:
                db.rollback()
                logger.exception(
                    "Post #%s saved, but failed to mark topic #%s as used",
                    saved_post.id,
                    selected_topic.id,
                )

        return saved_post

    except AIServiceError as error:

        raise HTTPException(
            status_code=error.status_code,
            detail=str(error)
        )

    except ValueError as error:

        raise HTTPException(
            status_code=500,
            detail=str(error)
        )

    except RuntimeError as error:

        raise HTTPException(
            status_code=502,
            detail=str(error)
        )

    except SQLAlchemyError:

        raise HTTPException(
            status_code=500,
            detail="Content generated but database saving failed."
        )


@router.post(
    "/import",
    response_model=GeneratedPostResponse
)
def import_post(
    request: ImportPostRequest,
    db: Session = Depends(get_db)
):
    """
    Save a carousel post created manually (e.g., by copying the prompt into
    free ChatGPT/Gemini Web and pasting the returned JSON here) as a draft.
    """
    data = request.post
    post = GeneratedPostModel(
        topic=data.topic[:255],
        title=data.title[:255],
        hook=data.hook,
        slides=[slide.model_dump() for slide in data.slides],
        caption=data.caption,
        hashtags=list(data.hashtags or []),
        call_to_action=data.call_to_action,
        image_style=data.image_style,
        provider_used=(request.provider_used or "manual")[:30].lower(),
        niche=(request.niche or "Technology")[:100],
        audience=(request.audience or "Beginner developers")[:255],
        status=PostStatus.DRAFT.value,
    )

    try:
        db.add(post)
        db.commit()
        db.refresh(post)
        logger.info("Imported manual JSON post saved as draft. ID: %s", post.id)
        return post
    except SQLAlchemyError:
        db.rollback()
        logger.exception("Database error while importing JSON post")
        raise HTTPException(
            status_code=500,
            detail="Failed to save imported post to PostgreSQL."
        )


@router.get(
    "/",
    response_model=list[GeneratedPostResponse]
)
def get_all_posts(
    db: Session = Depends(get_db),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=10, ge=1, le=100),
    topic: str | None = None,
    provider: str | None = None,
    status: PostStatus | None = None
):
    """
    Retrieve generated posts with pagination and optional filters.
    """

    query = db.query(GeneratedPostModel)

    # Filter by topic
    if topic:
        query = query.filter(
            GeneratedPostModel.topic.ilike(f"%{topic}%")
        )

    # Filter by AI provider
    if provider:
        query = query.filter(
            GeneratedPostModel.provider_used == provider.lower()
        )

    # Filter by workflow status
    if status:
        query = query.filter(
            GeneratedPostModel.status == status.value
        )

    posts = (
        query
        .order_by(GeneratedPostModel.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )

    return posts


@router.get(
    "/{post_id}",
    response_model=GeneratedPostResponse
)
def get_post_by_id(
    post_id: int,
    db: Session = Depends(get_db)
):
    """
    Retrieve a single generated post using its ID.
    """

    post = (
        db.query(GeneratedPostModel)
        .filter(GeneratedPostModel.id == post_id)
        .first()
    )

    if not post:
        raise HTTPException(
            status_code=404,
            detail=f"Post with ID {post_id} not found"
        )

    return post


@router.patch(
    "/{post_id}",
    response_model=GeneratedPostResponse
)
def update_post(
    post_id: int,
    request: GeneratedPostUpdate,
    db: Session = Depends(get_db)
):
    """
    Update selected fields of an existing generated post.
    """

    post = (
        db.query(GeneratedPostModel)
        .filter(GeneratedPostModel.id == post_id)
        .first()
    )

    if not post:
        raise HTTPException(
            status_code=404,
            detail=f"Post with ID {post_id} not found"
        )

    update_data = request.model_dump(
        exclude_unset=True,
        exclude_none=True
    )

    if not update_data:
        raise HTTPException(
            status_code=400,
            detail="No fields provided for update"
        )

    for field, value in update_data.items():
        setattr(post, field, value)

    post.updated_at = datetime.now(timezone.utc)

    try:
        db.commit()
        db.refresh(post)

        return post

    except SQLAlchemyError:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Failed to update generated post"
        )


@router.patch(
    "/{post_id}/status",
    response_model=GeneratedPostResponse
)
def update_post_status(
    post_id: int,
    request: PostStatusUpdate,
    db: Session = Depends(get_db)
):
    """
    Update a post's lifecycle status and optional scheduling metadata.

    Supported statuses: draft, approved, scheduled, published, failed.
    """

    post = (
        db.query(GeneratedPostModel)
        .filter(GeneratedPostModel.id == post_id)
        .first()
    )

    if not post:
        raise HTTPException(
            status_code=404,
            detail=f"Post with ID {post_id} not found"
        )

    try:
        current_status = PostStatus(post.status)
    except ValueError:
        current_status = PostStatus.DRAFT

    target_status = request.status
    allowed = ALLOWED_STATUS_TRANSITIONS.get(current_status, set())

    if target_status not in allowed:
        raise HTTPException(
            status_code=409,
            detail=(
                f"Cannot transition post from '{current_status.value}' "
                f"to '{target_status.value}'."
            )
        )

    now = datetime.now(timezone.utc)

    if target_status == PostStatus.SCHEDULED:
        if request.scheduled_at is None:
            raise HTTPException(
                status_code=422,
                detail="scheduled_at is required when setting status to 'scheduled'."
            )

        scheduled_dt = request.scheduled_at
        if scheduled_dt.tzinfo is None:
            scheduled_dt = scheduled_dt.replace(tzinfo=timezone.utc)
        else:
            scheduled_dt = scheduled_dt.astimezone(timezone.utc)

        if scheduled_dt <= now:
            raise HTTPException(
                status_code=422,
                detail="scheduled_at must be a future date and time."
            )

        post.scheduled_at = scheduled_dt
        post.publish_error = None

    elif target_status in (PostStatus.DRAFT, PostStatus.APPROVED):
        post.scheduled_at = None
        post.publish_error = None

    elif target_status == PostStatus.PUBLISHED:
        post.published_at = post.published_at or now
        post.scheduled_at = None
        post.publish_error = None

    elif target_status == PostStatus.FAILED:
        post.publish_error = (
            request.publish_error
            if request.publish_error is not None
            else post.publish_error
        )

    post.status = target_status.value
    post.updated_at = now

    try:
        db.commit()
        db.refresh(post)

        logger.info(
            "Post %s status updated: %s -> %s",
            post.id,
            current_status.value,
            target_status.value
        )

        return post

    except SQLAlchemyError:
        db.rollback()

        logger.exception(
            "Database error while updating status for post %s",
            post_id
        )

        raise HTTPException(
            status_code=500,
            detail="Failed to update post status"
        )


@router.post(
    "/{post_id}/duplicate",
    response_model=GeneratedPostResponse
)
def duplicate_post(
    post_id: int,
    db: Session = Depends(get_db)
):
    """
    Create a draft duplicate of an existing generated carousel post.
    """

    source = (
        db.query(GeneratedPostModel)
        .filter(GeneratedPostModel.id == post_id)
        .first()
    )

    if not source:
        raise HTTPException(
            status_code=404,
            detail=f"Post with ID {post_id} not found"
        )

    copy_title = f"{source.title} (Copy)"
    if len(copy_title) > 255:
        copy_title = f"{source.title[:248]} (Copy)"

    duplicate = GeneratedPostModel(
        topic=source.topic,
        title=copy_title,
        hook=source.hook,
        slides=[dict(s) for s in (source.slides or [])],
        caption=source.caption,
        hashtags=list(source.hashtags or []),
        call_to_action=source.call_to_action,
        image_style=source.image_style,
        provider_used=source.provider_used,
        niche=source.niche,
        audience=source.audience,
        status=PostStatus.DRAFT.value,
    )

    try:
        db.add(duplicate)
        db.commit()
        db.refresh(duplicate)

        logger.info("Duplicated post %s -> new draft ID %s", post_id, duplicate.id)
        return duplicate

    except SQLAlchemyError:
        db.rollback()
        logger.exception("Database error while duplicating post %s", post_id)
        raise HTTPException(
            status_code=500,
            detail="Failed to duplicate post"
        )


@router.post(
    "/{post_id}/generate-reel-prompt",
    response_model=ReelPromptResponse,
)
def generate_reel_prompt_from_post(
    post_id: int,
    request: ReelPromptFromPostRequest,
    db: Session = Depends(get_db),
):
    """
    Generate a complementary AI Reel Prompt linked to an existing saved carousel.
    Allows multiple prompt versions per carousel and never duplicates the carousel.
    """
    post = (
        db.query(GeneratedPostModel)
        .filter(GeneratedPostModel.id == post_id)
        .first()
    )

    if not post:
        raise HTTPException(
            status_code=404,
            detail=f"Post with ID {post_id} not found",
        )

    try:
        record = generate_and_save_reel_prompt(
            db,
            topic=post.topic,
            niche=post.niche,
            audience=post.audience,
            tone="Friendly and educational",
            duration=request.duration,
            visual_style=request.visual_style,
            language=request.language,
            aspect_ratio=request.aspect_ratio,
            provider_name=request.provider,
            original_post=post,
            variation_note=request.variation_note,
        )
        return serialize_reel_prompt(record, original_post_title=post.title)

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


@router.delete("/{post_id}")
def delete_post(
    post_id: int,
    db: Session = Depends(get_db)
):
    """
    Delete a generated post by ID.
    """

    post = (
        db.query(GeneratedPostModel)
        .filter(GeneratedPostModel.id == post_id)
        .first()
    )

    if not post:
        raise HTTPException(
            status_code=404,
            detail=f"Post with ID {post_id} not found"
        )

    try:
        db.delete(post)
        db.commit()

        return {
            "message": "Post deleted successfully",
            "post_id": post_id
        }

    except SQLAlchemyError:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Failed to delete generated post"
        )
