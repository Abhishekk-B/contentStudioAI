from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.generated_post import PostStatus


class GeneratedPostResponse(BaseModel):

    id: int
    topic: str
    title: str
    hook: str
    slides: list[dict]
    caption: str
    hashtags: list[str]
    call_to_action: str
    image_style: str
    provider_used: str
    niche: str
    audience: str
    status: PostStatus = PostStatus.DRAFT
    scheduled_at: datetime | None = None
    published_at: datetime | None = None
    publish_error: str | None = None
    created_at: datetime
    updated_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class GeneratedPostUpdate(BaseModel):

    topic: str | None = Field(default=None, max_length=255)
    title: str | None = Field(default=None, max_length=255)
    hook: str | None = None
    slides: list[dict] | None = None
    caption: str | None = None
    hashtags: list[str] | None = None
    call_to_action: str | None = None
    image_style: str | None = None
    niche: str | None = Field(default=None, max_length=100)
    audience: str | None = Field(default=None, max_length=255)

    model_config = ConfigDict(extra="forbid")


class PostStatusUpdate(BaseModel):

    status: PostStatus
    scheduled_at: datetime | None = None
    publish_error: str | None = Field(default=None, max_length=2000)

    model_config = ConfigDict(extra="forbid")
