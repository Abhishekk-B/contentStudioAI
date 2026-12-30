import logging
import re
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.generated_image import GeneratedImage
from app.models.generated_post import GeneratedPost
from app.schemas.render import (
    RenderCarouselRequest,
    RenderCarouselResponse,
    RenderSlideRequest,
    RenderedSlideResult,
)
from app.services.carousel_renderer import (
    FONT_REGISTRY,
    FORMAT_DIMENSIONS,
    TEMPLATE_PRESETS,
    render_carousel_slide,
    save_rendered_slide,
)
from app.services.image_storage import get_media_root

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/v1/render",
    tags=["Carousel Design Renderer"],
)


def _slugify(value: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9]+", "_", (value or "carousel").lower()).strip("_")
    return cleaned[:40] or "carousel"


def _merge_slide_options(base_opts, slide: dict | None):
    """Merge optional per-slide `design` overrides over the carousel defaults."""
    if not slide or not isinstance(slide.get("design"), dict):
        return base_opts
    allowed = {
        "template",
        "font",
        "text_align",
        "background_mode",
        "background_color",
        "gradient_end_color",
        "text_color",
        "accent_color",
        "padding",
        "show_page_number",
        "show_text_overlay",
        "show_background_image",
        "logo_placement",
        "overlay_opacity",
    }
    overrides = {
        k: v
        for k, v in slide["design"].items()
        if k in allowed and v is not None and v != ""
    }
    if not overrides:
        return base_opts
    try:
        return base_opts.model_copy(update=overrides)
    except Exception:
        return base_opts


def _resolve_background_path(
    db: Session,
    *,
    post_id: int | None,
    slide_number: int,
    image_id: int | None,
    background_mode: str,
    use_ai_if_available: bool,
) -> str | None:
    if background_mode in ("solid", "gradient"):
        return None
    if background_mode == "template" and not use_ai_if_available:
        return None

    record: GeneratedImage | None = None
    if image_id is not None:
        record = db.query(GeneratedImage).filter(GeneratedImage.id == image_id).first()
    elif post_id is not None and (background_mode == "ai_image" or use_ai_if_available):
        record = (
            db.query(GeneratedImage)
            .filter(
                GeneratedImage.post_id == post_id,
                GeneratedImage.slide_number == slide_number,
            )
            .order_by(GeneratedImage.created_at.desc())
            .first()
        )
        # If rendering Slide 01 and no dedicated Slide 01 image exists,
        # automatically use the post's uploaded/generated Cover image (slide_number=0).
        if not record and slide_number == 1:
            record = (
                db.query(GeneratedImage)
                .filter(
                    GeneratedImage.post_id == post_id,
                    GeneratedImage.slide_number == 0,
                )
                .order_by(GeneratedImage.created_at.desc())
                .first()
            )

    if not record:
        return None

    candidate = (get_media_root() / record.image_path).resolve()
    try:
        candidate.relative_to(get_media_root())
    except ValueError:
        return None

    return str(candidate) if Path(candidate).is_file() else None


@router.get("/options")
def get_render_options():
    """Return available Pillow templates, formats, fonts, and layout choices."""
    return {
        "templates": [
            {
                "id": t["id"],
                "name": t["name"],
                "description": t["description"],
                "bg": t["bg"],
                "bg_end": t["bg_end"],
                "text": t["text"],
                "accent": t["accent"],
                "default_font": t["default_font"],
                "is_dark": t["is_dark"],
            }
            for t in TEMPLATE_PRESETS.values()
        ],
        "formats": [
            {"id": key, "width": dims[0], "height": dims[1]}
            for key, dims in FORMAT_DIMENSIONS.items()
        ],
        "fonts": [
            {"id": key, "label": spec["label"]}
            for key, spec in FONT_REGISTRY.items()
        ],
        "alignments": ["left", "center", "right"],
        "logo_placements": ["top-left", "top-right", "bottom-left", "bottom-right"],
    }


@router.post("/slide", response_model=RenderedSlideResult)
def render_single_slide(
    request: RenderSlideRequest,
    db: Session = Depends(get_db),
):
    """Render a single carousel slide (from a saved post or custom text) to PNG."""
    heading = (request.heading or "").strip()
    content = (request.content or "").strip()
    total_slides = request.total_slides
    slug = "preview"
    subtitle = request.subtitle_label

    match = None
    if request.post_id is not None:
        post = (
            db.query(GeneratedPost)
            .filter(GeneratedPost.id == request.post_id)
            .first()
        )
        if not post:
            raise HTTPException(
                status_code=404,
                detail=f"Post with ID {request.post_id} not found.",
            )
        slug = _slugify(post.topic)
        slides = post.slides or []
        total_slides = max(1, len(slides))

        if request.is_cover:
            heading = heading or post.title
            content = content or post.hook
        else:
            match = next(
                (
                    s
                    for idx, s in enumerate(slides)
                    if int(s.get("slide_number", idx + 1)) == request.slide_number
                ),
                None,
            )
            if not match:
                raise HTTPException(
                    status_code=404,
                    detail=f"Slide {request.slide_number} not found in post #{post.id}.",
                )
            heading = heading or match.get("heading", "")
            content = content or match.get("content", "")

    if not heading:
        raise HTTPException(
            status_code=422,
            detail="Slide heading is required (provide heading or a valid post_id).",
        )

    opts = _merge_slide_options(request.options, match)
    bg_path = (
        _resolve_background_path(
            db,
            post_id=request.post_id,
            slide_number=0 if request.is_cover else request.slide_number,
            image_id=request.image_id,
            background_mode=opts.background_mode,
            use_ai_if_available=opts.use_ai_background_if_available,
        )
        if opts.show_background_image
        else None
    )

    png_bytes, width, height, used_ai_bg = render_carousel_slide(
        heading=heading,
        content=content,
        slide_number=request.slide_number,
        total_slides=total_slides,
        template_id=opts.template,
        canvas_format=opts.format,
        font_key=opts.font,
        text_align=opts.text_align,
        background_mode=opts.background_mode,
        background_color=opts.background_color,
        gradient_end_color=opts.gradient_end_color,
        text_color=opts.text_color,
        accent_color=opts.accent_color,
        brand_handle=opts.brand_handle,
        logo_placement=opts.logo_placement,
        padding=opts.padding,
        show_page_number=opts.show_page_number,
        show_text_overlay=opts.show_text_overlay,
        subtitle_label=subtitle,
        background_image_path=bg_path,
        overlay_opacity=opts.overlay_opacity,
        is_cover=request.is_cover,
    )

    rel_path = save_rendered_slide(
        png_bytes,
        post_id=request.post_id,
        slide_number=0 if request.is_cover else request.slide_number,
        slug=slug,
    )

    return RenderedSlideResult(
        slide_number=0 if request.is_cover else request.slide_number,
        heading=heading,
        file_path=rel_path,
        image_url=f"/media/{rel_path}",
        width=width,
        height=height,
        format=opts.format,
        template=opts.template,
        used_ai_background=used_ai_bg,
    )


@router.post("/carousel", response_model=RenderCarouselResponse)
def render_full_carousel(
    request: RenderCarouselRequest,
    db: Session = Depends(get_db),
):
    """Render every slide of a saved post into high-resolution PNG files."""
    post = (
        db.query(GeneratedPost)
        .filter(GeneratedPost.id == request.post_id)
        .first()
    )
    if not post:
        raise HTTPException(
            status_code=404,
            detail=f"Post with ID {request.post_id} not found.",
        )

    slides = post.slides or []
    if not slides:
        raise HTTPException(
            status_code=400,
            detail=f"Post #{post.id} has no slides to render.",
        )

    opts = request.options
    slug = _slugify(post.topic)
    total = len(slides)
    rendered_items: list[RenderedSlideResult] = []

    for idx, slide in enumerate(slides):
        slide_num = int(slide.get("slide_number", idx + 1))
        heading = (slide.get("heading") or f"Slide {slide_num}").strip()
        content = (slide.get("content") or "").strip()
        opts = _merge_slide_options(request.options, slide)

        bg_path = (
            _resolve_background_path(
                db,
                post_id=post.id,
                slide_number=slide_num,
                image_id=None,
                background_mode=opts.background_mode,
                use_ai_if_available=opts.use_ai_background_if_available,
            )
            if opts.show_background_image
            else None
        )

        png_bytes, width, height, used_ai_bg = render_carousel_slide(
            heading=heading,
            content=content,
            slide_number=slide_num,
            total_slides=total,
            template_id=opts.template,
            canvas_format=opts.format,
            font_key=opts.font,
            text_align=opts.text_align,
            background_mode=opts.background_mode,
            background_color=opts.background_color,
            gradient_end_color=opts.gradient_end_color,
            text_color=opts.text_color,
            accent_color=opts.accent_color,
            brand_handle=opts.brand_handle,
            logo_placement=opts.logo_placement,
            padding=opts.padding,
            show_page_number=opts.show_page_number,
            show_text_overlay=opts.show_text_overlay,
            background_image_path=bg_path,
            overlay_opacity=opts.overlay_opacity,
        )

        rel_path = save_rendered_slide(
            png_bytes,
            post_id=post.id,
            slide_number=slide_num,
            slug=slug,
        )

        rendered_items.append(
            RenderedSlideResult(
                slide_number=slide_num,
                heading=heading,
                file_path=rel_path,
                image_url=f"/media/{rel_path}",
                width=width,
                height=height,
                format=opts.format,
                template=opts.template,
                used_ai_background=used_ai_bg,
            )
        )

    return RenderCarouselResponse(
        post_id=post.id,
        title=post.title,
        template=opts.template,
        format=opts.format,
        total_slides=total,
        slides=rendered_items,
    )
