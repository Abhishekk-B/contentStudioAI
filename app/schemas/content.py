
from pydantic import BaseModel, Field
from typing import Literal


class ContentGenerationRequest(BaseModel):

    niche: str = "Technology"
    topic: str | None = None
    topic_id: int | None = Field(default=None, ge=1)
    audience: str = "Beginner developers"
    post_type: Literal["carousel"] = "carousel"
    slide_count: int = Field(
        default=6,
        ge=3,
        le=10)

    language: str = "English"
    tone: str = "Friendly and educational"
    provider: Literal["openai", "gemini"] | None = None


class CarouselSlide(BaseModel):

    slide_number: int
    heading: str
    content: str
    visual_direction: str


class GeneratedPost(BaseModel):

    topic: str
    title: str
    hook: str
    slides: list[CarouselSlide]
    caption: str
    hashtags: list[str]
    call_to_action: str
    image_style: str
