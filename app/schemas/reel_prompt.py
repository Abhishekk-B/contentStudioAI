from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.post import GeneratedPostResponse

ReelDuration = Literal[15, 30, 45, 60]
ReelVisualStyle = Literal[
    "Cinematic",
    "Educational",
    "Animated",
    "Realistic",
    "Tech/Developer",
]
ReelLanguage = Literal["English", "Hindi", "Hinglish"]
ReelAspectRatio = Literal["9:16", "16:9", "1:1"]
ProviderName = Literal["openai", "gemini"]


class ReelPromptStructuredOutput(BaseModel):
    """Structured AI response validated strictly with Pydantic."""

    topic: str = Field(min_length=2, max_length=255)
    prompt: str = Field(min_length=80)


class ReelPromptGenerateRequest(BaseModel):
    """Standalone AI Reel Prompt generation request."""

    niche: str = Field(default="Technology", min_length=2, max_length=100)
    topic: str = Field(min_length=3, max_length=255)
    topic_id: int | None = Field(default=None, ge=1)
    audience: str = Field(default="Beginner developers", min_length=2, max_length=255)
    tone: str = Field(default="Friendly and educational", min_length=2, max_length=100)
    duration: ReelDuration = 30
    visual_style: ReelVisualStyle = "Tech/Developer"
    language: ReelLanguage = "English"
    aspect_ratio: ReelAspectRatio = "9:16"
    provider: ProviderName | None = None
    variation_note: str | None = Field(default=None, max_length=500)


class ReelPromptFromPostRequest(BaseModel):
    """Generate a complementary Reel Prompt from an existing saved carousel post."""

    duration: ReelDuration = 30
    visual_style: ReelVisualStyle = "Tech/Developer"
    language: ReelLanguage = "English"
    aspect_ratio: ReelAspectRatio = "9:16"
    provider: ProviderName | None = None
    variation_note: str | None = Field(default=None, max_length=500)


class GenerateBothRequest(BaseModel):
    """Combined Carousel + complementary AI Reel Prompt workflow."""

    niche: str = Field(default="Technology", min_length=2, max_length=100)
    topic: str | None = Field(default=None, max_length=255)
    topic_id: int | None = Field(default=None, ge=1)
    audience: str = Field(default="Beginner developers", min_length=2, max_length=255)
    post_type: Literal["carousel"] = "carousel"
    slide_count: int = Field(default=6, ge=3, le=10)
    language: str = Field(default="English", min_length=2, max_length=50)
    tone: str = Field(default="Friendly and educational", min_length=2, max_length=100)
    provider: ProviderName | None = None

    # Reel Prompt settings
    duration: ReelDuration = 30
    visual_style: ReelVisualStyle = "Tech/Developer"
    reel_language: ReelLanguage = "English"
    aspect_ratio: ReelAspectRatio = "9:16"
    reel_provider: ProviderName | None = None


class ReelPromptUpdate(BaseModel):
    """Editable fields on a saved Reel Prompt."""

    topic: str | None = Field(default=None, min_length=2, max_length=255)
    prompt: str | None = Field(default=None, min_length=10)
    duration: ReelDuration | None = None
    visual_style: ReelVisualStyle | None = None
    language: ReelLanguage | None = None
    aspect_ratio: ReelAspectRatio | None = None

    model_config = ConfigDict(extra="forbid")


class ReelPromptResponse(BaseModel):

    id: int
    original_post_id: int | None = None
    original_post_title: str | None = None
    topic: str
    prompt: str
    duration: int
    visual_style: str
    language: str
    aspect_ratio: str
    provider_used: str
    created_at: datetime
    updated_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class GenerateBothResponse(BaseModel):

    post: GeneratedPostResponse
    reel_prompt: ReelPromptResponse | None = None
    reel_prompt_error: str | None = None
    partial_success: bool = False
    topic_marked_used: bool = False
