from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

TemplateId = Literal[
    "minimal",
    "modern",
    "dark_tech",
    "gradient",
    "editorial",
    "professional",
    "infographic",
]

CanvasFormat = Literal["1:1", "4:5", "9:16"]

FontKey = Literal[
    "modern_sans",
    "geometric",
    "editorial_serif",
    "tech_mono",
    "classic_sans",
    "clean_display",
]

TextAlign = Literal["left", "center", "right"]

LogoPlacement = Literal["top-left", "top-right", "bottom-left", "bottom-right"]

BackgroundMode = Literal["template", "solid", "gradient", "ai_image"]


class RenderStyleConfig(BaseModel):

    template: TemplateId = "dark_tech"
    format: CanvasFormat = "4:5"
    font: FontKey = "modern_sans"
    text_align: TextAlign = "left"
    background_mode: BackgroundMode = "template"
    background_color: str | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    gradient_end_color: str | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    text_color: str | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    accent_color: str | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    brand_handle: str = Field(default="@contentstudio.ai", max_length=60)
    logo_placement: LogoPlacement = "top-left"
    padding: int = Field(default=84, ge=48, le=160)
    show_page_number: bool = True
    show_text_overlay: bool = True
    show_background_image: bool = True
    use_ai_background_if_available: bool = True
    overlay_opacity: float = Field(default=0.62, ge=0.0, le=0.92)

    model_config = ConfigDict(extra="forbid")


class RenderSlideRequest(BaseModel):

    post_id: int | None = Field(default=None, ge=1)
    slide_number: int = Field(default=1, ge=1, le=20)
    total_slides: int = Field(default=6, ge=1, le=20)
    heading: str | None = Field(default=None, max_length=240)
    content: str | None = Field(default=None, max_length=1200)
    subtitle_label: str | None = Field(default=None, max_length=80)
    image_id: int | None = Field(default=None, ge=1)
    is_cover: bool = False
    options: RenderStyleConfig = Field(default_factory=RenderStyleConfig)

    model_config = ConfigDict(extra="forbid")


class RenderCarouselRequest(BaseModel):

    post_id: int = Field(ge=1)
    options: RenderStyleConfig = Field(default_factory=RenderStyleConfig)

    model_config = ConfigDict(extra="forbid")


class RenderedSlideResult(BaseModel):

    slide_number: int
    heading: str
    file_path: str
    image_url: str
    width: int
    height: int
    format: str
    template: str
    used_ai_background: bool = False


class RenderCarouselResponse(BaseModel):

    post_id: int
    title: str
    template: str
    format: str
    total_slides: int
    slides: list[RenderedSlideResult]
