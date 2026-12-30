from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

AspectRatio = Literal["1:1", "4:5", "9:16"]
ImageProviderName = Literal["openai", "gemini"]

IMAGE_STYLES = [
    "Minimalist",
    "Modern technology",
    "Futuristic",
    "Editorial",
    "3D illustration",
    "Flat illustration",
    "Gradient",
    "Photorealistic",
    "Professional infographic",
]


class ImageGenerationRequest(BaseModel):

    prompt: str | None = Field(default=None, max_length=2000)
    post_id: int | None = Field(default=None, ge=1)
    slide_number: int | None = Field(default=None, ge=0, le=20)
    is_cover: bool = False
    style: str = Field(default="Modern technology", max_length=100)
    aspect_ratio: AspectRatio = "4:5"
    provider: ImageProviderName | None = None

    model_config = ConfigDict(extra="forbid")


class CarouselImageGenerationRequest(BaseModel):

    post_id: int = Field(ge=1)
    slide_numbers: list[int] | None = None
    include_cover: bool = False
    style: str = Field(default="Modern technology", max_length=100)
    aspect_ratio: AspectRatio = "4:5"
    provider: ImageProviderName | None = None
    overwrite_existing: bool = True

    model_config = ConfigDict(extra="forbid")


class GeneratedImageResponse(BaseModel):

    id: int
    post_id: int | None = None
    slide_number: int | None = None
    image_path: str
    image_url: str
    image_prompt: str
    style: str
    aspect_ratio: str
    provider: str
    model_used: str
    width: int
    height: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

    @classmethod
    def from_orm_model(cls, image) -> "GeneratedImageResponse":
        rel_path = image.image_path.replace("\\", "/").lstrip("/")
        return cls(
            id=image.id,
            post_id=image.post_id,
            slide_number=image.slide_number,
            image_path=rel_path,
            image_url=f"/media/{rel_path}",
            image_prompt=image.image_prompt,
            style=image.style,
            aspect_ratio=image.aspect_ratio,
            provider=image.provider,
            model_used=image.model_used,
            width=image.width,
            height=image.height,
            created_at=image.created_at,
        )


class CarouselImageError(BaseModel):

    slide_number: int
    message: str


class CarouselImageGenerationResponse(BaseModel):

    post_id: int
    total_requested: int
    total_succeeded: int
    generated: list[GeneratedImageResponse]
    errors: list[CarouselImageError]
