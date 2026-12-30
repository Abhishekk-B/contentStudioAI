from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.generated_post import GeneratedPost
from app.routers.render import _merge_slide_options, _resolve_background_path
from app.schemas.render import RenderStyleConfig
from app.services.carousel_renderer import render_carousel_slide
from app.services.export_service import (
    build_caption_text,
    create_carousel_zip,
    png_bytes_to_jpg,
    slugify_filename,
)

router = APIRouter(
    prefix="/api/v1/export",
    tags=["Carousel Export (PNG/JPG/ZIP)"],
)

ExportFormat = Literal["png", "jpg"]


class ExportSlideRequest(BaseModel):

    post_id: int = Field(ge=1)
    slide_number: int = Field(ge=1, le=20)
    file_format: ExportFormat = "png"
    options: RenderStyleConfig = Field(default_factory=RenderStyleConfig)

    model_config = ConfigDict(extra="forbid")


class ExportCarouselZipRequest(BaseModel):

    post_id: int = Field(ge=1)
    file_format: ExportFormat = "png"
    include_caption_txt: bool = True
    options: RenderStyleConfig = Field(default_factory=RenderStyleConfig)

    model_config = ConfigDict(extra="forbid")


@router.post("/slide")
def export_single_slide(
    request: ExportSlideRequest,
    db: Session = Depends(get_db),
):
    """Render and download a single carousel slide as high-res PNG or JPG."""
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

    opts = _merge_slide_options(request.options, match)
    bg_path = (
        _resolve_background_path(
            db,
            post_id=post.id,
            slide_number=request.slide_number,
            image_id=None,
            background_mode=opts.background_mode,
            use_ai_if_available=opts.use_ai_background_if_available,
        )
        if opts.show_background_image
        else None
    )

    png_bytes, _, _, _ = render_carousel_slide(
        heading=(match.get("heading") or f"Slide {request.slide_number}").strip(),
        content=(match.get("content") or "").strip(),
        slide_number=request.slide_number,
        total_slides=max(1, len(slides)),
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

    slug = slugify_filename(post.topic)
    ext = request.file_format
    filename = f"{slug}_slide_{request.slide_number:02d}.{ext}"

    if ext == "jpg":
        payload = png_bytes_to_jpg(png_bytes)
        media_type = "image/jpeg"
    else:
        payload = png_bytes
        media_type = "image/png"

    return Response(
        content=payload,
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
        },
    )


@router.post("/carousel-zip")
def export_carousel_zip(
    request: ExportCarouselZipRequest,
    db: Session = Depends(get_db),
):
    """Render all slides in sequence and download as a single ZIP archive."""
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
            detail=f"Post #{post.id} has no slides to export.",
        )

    opts = request.options
    slug = slugify_filename(post.topic)
    ext = request.file_format
    total = len(slides)
    entries: list[tuple[str, bytes]] = []

    for idx, slide in enumerate(slides):
        slide_num = int(slide.get("slide_number", idx + 1))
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

        png_bytes, _, _, _ = render_carousel_slide(
            heading=(slide.get("heading") or f"Slide {slide_num}").strip(),
            content=(slide.get("content") or "").strip(),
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

        file_bytes = png_bytes_to_jpg(png_bytes) if ext == "jpg" else png_bytes
        entries.append((f"{slug}_slide_{slide_num:02d}.{ext}", file_bytes))

    if request.include_caption_txt:
        caption_txt = build_caption_text(
            title=post.title,
            caption=post.caption,
            call_to_action=post.call_to_action,
            hashtags=post.hashtags or [],
        )
        entries.append(("caption.txt", caption_txt.encode("utf-8")))

    zip_bytes = create_carousel_zip(entries)
    zip_filename = f"{slug}_carousel.zip"

    return Response(
        content=zip_bytes,
        media_type="application/zip",
        headers={
            "Content-Disposition": f'attachment; filename="{zip_filename}"',
        },
    )
