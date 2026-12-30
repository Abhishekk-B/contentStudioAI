import io
import logging
import re
import zipfile

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import Response
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models.generated_image import GeneratedImage
from app.models.generated_post import GeneratedPost
from app.schemas.image import (
    CarouselImageError,
    CarouselImageGenerationRequest,
    CarouselImageGenerationResponse,
    GeneratedImageResponse,
    IMAGE_STYLES,
    ImageGenerationRequest,
)
from app.services.gemini_service import AIServiceError
from app.services.image_provider import ImageProvider
from app.services.image_storage import (
    delete_image_file,
    get_media_root,
    save_generated_image_bytes,
)
from app.services.export_service import (
    build_caption_text,
    create_carousel_zip,
    slugify_filename,
)

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/v1/images",
    tags=["AI Image Generation"],
)


def _derive_slide_prompt(post: GeneratedPost, slide_number: int) -> str:
    """Build a meaningful visual prompt from a saved post's slide visual direction."""
    if slide_number == 0:
        return (
            f"Cover visual for Instagram carousel titled '{post.title}'. "
            f"Topic: {post.topic}. Hook theme: {post.hook}. "
            f"Style inspiration: {post.image_style}."
        )

    slides = post.slides or []
    for idx, slide in enumerate(slides):
        num = slide.get("slide_number", idx + 1)
        if int(num) == slide_number:
            visual_dir = (slide.get("visual_direction") or "").strip()
            if visual_dir:
                return f"{visual_dir}. Theme context: {slide.get('heading', post.topic)}."
            return (
                f"Visual illustrating '{slide.get('heading', post.topic)}': "
                f"{slide.get('content', post.topic)}."
            )

    raise HTTPException(
        status_code=404,
        detail=f"Slide {slide_number} not found in post #{post.id}.",
    )


def _persist_image(
    db: Session,
    *,
    image_bytes: bytes,
    post_id: int | None,
    slide_number: int | None,
    prompt: str,
    style: str,
    aspect_ratio: str,
    provider: str,
    model_used: str,
) -> GeneratedImage:
    relative_path, width, height = save_generated_image_bytes(
        image_bytes=image_bytes,
        post_id=post_id,
        slide_number=slide_number,
    )

    record = GeneratedImage(
        post_id=post_id,
        slide_number=slide_number,
        image_path=relative_path,
        image_prompt=(prompt or "")[:4000],
        style=(style or "Custom")[:100],
        aspect_ratio=(aspect_ratio or "4:5")[:20],
        provider=(provider or "unknown")[:30],
        model_used=(model_used or "unknown")[:100],
        width=width,
        height=height,
    )

    try:
        db.add(record)
        db.commit()
        db.refresh(record)
        return record
    except SQLAlchemyError:
        db.rollback()
        delete_image_file(relative_path)
        logger.exception("Database error while saving generated image metadata")
        raise


@router.get("/styles")
def get_image_styles():
    """Return supported image styles and aspect ratios."""
    return {
        "styles": IMAGE_STYLES,
        "aspect_ratios": ["1:1", "4:5", "9:16"],
        "default_provider": settings.DEFAULT_IMAGE_PROVIDER,
    }


@router.post("/generate", response_model=GeneratedImageResponse)
def generate_single_image(
    request: ImageGenerationRequest,
    db: Session = Depends(get_db),
):
    """
    Generate a single image (standalone, carousel cover, or specific slide)
    and persist both the PNG file and PostgreSQL metadata.
    """
    post: GeneratedPost | None = None
    slide_number = 0 if request.is_cover else request.slide_number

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

    prompt = (request.prompt or "").strip()
    if not prompt:
        if post is not None and slide_number is not None:
            prompt = _derive_slide_prompt(post, slide_number)
        else:
            raise HTTPException(
                status_code=422,
                detail="Provide either a custom prompt or a post_id with slide_number/is_cover.",
            )

    provider_name = (request.provider or settings.DEFAULT_IMAGE_PROVIDER).lower()

    try:
        image_service = ImageProvider.get_provider(provider_name)
        image_bytes, model_used = image_service.generate_image(
            prompt=prompt,
            style=request.style,
            aspect_ratio=request.aspect_ratio,
        )
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except AIServiceError as error:
        raise HTTPException(status_code=error.status_code, detail=str(error))
    except RuntimeError as error:
        raise HTTPException(status_code=502, detail=str(error))

    try:
        record = _persist_image(
            db=db,
            image_bytes=image_bytes,
            post_id=post.id if post else None,
            slide_number=slide_number,
            prompt=prompt,
            style=request.style,
            aspect_ratio=request.aspect_ratio,
            provider=provider_name,
            model_used=model_used,
        )
        return GeneratedImageResponse.from_orm_model(record)
    except SQLAlchemyError:
        raise HTTPException(
            status_code=500,
            detail="Image generated but saving metadata to PostgreSQL failed.",
        )


@router.post("/generate-carousel", response_model=CarouselImageGenerationResponse)
def generate_carousel_images(
    request: CarouselImageGenerationRequest,
    db: Session = Depends(get_db),
):
    """
    Generate images for all slides (or selected slide numbers) of a saved carousel.
    Individual slide failures are reported cleanly without aborting the entire batch.
    """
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
    available_numbers = [
        int(slide.get("slide_number", idx + 1))
        for idx, slide in enumerate(slides)
    ]

    if request.slide_numbers:
        target_numbers = [n for n in request.slide_numbers if n in available_numbers or n == 0]
    else:
        target_numbers = list(available_numbers)

    if request.include_cover and 0 not in target_numbers:
        target_numbers = [0, *target_numbers]

    if not target_numbers:
        raise HTTPException(
            status_code=400,
            detail="No valid slide numbers found to generate images for.",
        )

    if not request.overwrite_existing:
        existing_rows = (
            db.query(GeneratedImage.slide_number)
            .filter(GeneratedImage.post_id == post.id)
            .all()
        )
        existing_nums = {row[0] for row in existing_rows if row[0] is not None}
        target_numbers = [n for n in target_numbers if n not in existing_nums]

    provider_name = (request.provider or settings.DEFAULT_IMAGE_PROVIDER).lower()
    try:
        image_service = ImageProvider.get_provider(provider_name)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

    generated: list[GeneratedImageResponse] = []
    errors: list[CarouselImageError] = []

    for slide_num in target_numbers:
        try:
            prompt = _derive_slide_prompt(post, slide_num)
            image_bytes, model_used = image_service.generate_image(
                prompt=prompt,
                style=request.style,
                aspect_ratio=request.aspect_ratio,
            )
            record = _persist_image(
                db=db,
                image_bytes=image_bytes,
                post_id=post.id,
                slide_number=slide_num,
                prompt=prompt,
                style=request.style,
                aspect_ratio=request.aspect_ratio,
                provider=provider_name,
                model_used=model_used,
            )
            generated.append(GeneratedImageResponse.from_orm_model(record))
        except HTTPException as http_err:
            errors.append(
                CarouselImageError(slide_number=slide_num, message=str(http_err.detail))
            )
        except AIServiceError as ai_err:
            errors.append(
                CarouselImageError(slide_number=slide_num, message=str(ai_err))
            )
            # Stop immediately on account-wide quota/rate-limit exhaustion
            if ai_err.status_code == 429:
                remaining = target_numbers[target_numbers.index(slide_num) + 1 :]
                for skipped in remaining:
                    errors.append(
                        CarouselImageError(
                            slide_number=skipped,
                            message="Skipped due to rate limit / quota reached.",
                        )
                    )
                break
        except Exception as err:
            logger.exception("Unexpected error generating image for post %s slide %s", post.id, slide_num)
            errors.append(
                CarouselImageError(slide_number=slide_num, message=str(err))
            )

    return CarouselImageGenerationResponse(
        post_id=post.id,
        total_requested=len(target_numbers),
        total_succeeded=len(generated),
        generated=generated,
        errors=errors,
    )


@router.post("/upload", response_model=GeneratedImageResponse)
async def upload_manual_image(
    file: UploadFile = File(...),
    post_id: int | None = Form(default=None),
    slide_number: int | None = Form(default=None),
    prompt: str = Form(default="Manually uploaded visual asset"),
    style: str = Form(default="Custom upload"),
    aspect_ratio: str = Form(default="4:5"),
    db: Session = Depends(get_db),
):
    """
    Upload a manually created image (e.g., generated in Gemini Web, ChatGPT,
    Canva, or Ideogram when API quota is exhausted) and attach it to a slide.
    """
    if post_id is not None:
        post = (
            db.query(GeneratedPost)
            .filter(GeneratedPost.id == post_id)
            .first()
        )
        if not post:
            raise HTTPException(
                status_code=404,
                detail=f"Post with ID {post_id} not found.",
            )

    if not (file.content_type or "").startswith("image/"):
        raise HTTPException(
            status_code=400,
            detail="Only image files (PNG, JPG, WEBP) are supported.",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw_bytes) > 15 * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail="Image must be 15 MB or smaller.",
        )

    try:
        record = _persist_image(
            db=db,
            image_bytes=raw_bytes,
            post_id=post_id,
            slide_number=slide_number,
            prompt=prompt,
            style=style,
            aspect_ratio=aspect_ratio,
            provider="upload",
            model_used=file.filename or "manual-upload",
        )
        return GeneratedImageResponse.from_orm_model(record)
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Failed to save uploaded image")
        raise HTTPException(
            status_code=400,
            detail=f"Could not process uploaded image: {error}",
        )


IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}


def _natural_sort_key(name: str):
    return [int(part) if part.isdigit() else part.lower() for part in re.split(r"(\d+)", name)]


def _detect_slide_number_from_name(filename: str) -> int | None:
    stem = re.sub(r"\.[^.]+$", "", filename.rsplit("/", 1)[-1].rsplit("\\", 1)[-1]).lower()
    if "cover" in stem or "title" in stem or "thumb" in stem:
        return 0
    match = re.search(r"(?:slide[\s_-]*)?(\d{1,2})\b", stem)
    if match:
        num = int(match.group(1))
        if 0 <= num <= 20:
            return num
    return None


@router.post("/upload-bulk")
async def upload_bulk_images(
    files: list[UploadFile] = File(...),
    post_id: int = Form(...),
    start_with_cover: bool = Form(default=True),
    style: str = Form(default="Bulk upload"),
    aspect_ratio: str = Form(default="4:5"),
    db: Session = Depends(get_db),
):
    """
    Upload multiple image files OR a `.zip` archive at once and automatically
    assign each image to Cover (0) or Slide 01..N based on filename or order.
    """
    post = (
        db.query(GeneratedPost)
        .filter(GeneratedPost.id == post_id)
        .first()
    )
    if not post:
        raise HTTPException(
            status_code=404,
            detail=f"Post with ID {post_id} not found.",
        )

    extracted: list[tuple[str, bytes]] = []
    errors: list[dict] = []

    for upload in files:
        raw = await upload.read()
        fname = upload.filename or "image.png"
        lower = fname.lower()

        if lower.endswith(".zip"):
            try:
                with zipfile.ZipFile(io.BytesIO(raw)) as zf:
                    members = sorted(
                        [
                            info for info in zf.infolist()
                            if not info.is_dir()
                            and "__macosx" not in info.filename.lower()
                            and any(info.filename.lower().endswith(ext) for ext in IMAGE_EXTENSIONS)
                        ],
                        key=lambda info: _natural_sort_key(info.filename),
                    )
                    for info in members:
                        extracted.append((info.filename.rsplit("/", 1)[-1], zf.read(info)))
            except Exception as error:
                errors.append({"filename": fname, "message": f"Invalid ZIP: {error}"})
        elif any(lower.endswith(ext) for ext in IMAGE_EXTENSIONS) or (upload.content_type or "").startswith("image/"):
            if raw:
                extracted.append((fname, raw))
        else:
            errors.append({"filename": fname, "message": "Unsupported file type (use PNG, JPG, WEBP, or ZIP)."})

    if not extracted:
        raise HTTPException(
            status_code=400,
            detail="No valid image files found in the uploaded selection.",
        )

    # Natural sort so image_1, image_2, image_10 stay in exact order
    extracted.sort(key=lambda item: _natural_sort_key(item[0]))

    max_slide = max(1, len(post.slides or []))
    detected_nums = [_detect_slide_number_from_name(name) for name, _ in extracted]
    use_sequential = len(set(n for n in detected_nums if n is not None)) < len(extracted)

    saved_items: list[GeneratedImageResponse] = []
    for idx, (fname, img_bytes) in enumerate(extracted):
        if len(img_bytes) > 15 * 1024 * 1024:
            errors.append({"filename": fname, "message": "File exceeds 15 MB limit."})
            continue

        if not use_sequential and detected_nums[idx] is not None:
            slide_num = detected_nums[idx]
        else:
            slide_num = idx if start_with_cover else idx + 1
            if slide_num > max_slide:
                slide_num = max_slide

        try:
            record = _persist_image(
                db=db,
                image_bytes=img_bytes,
                post_id=post.id,
                slide_number=slide_num,
                prompt=f"Bulk uploaded for slide {slide_num}: {fname}",
                style=style,
                aspect_ratio=aspect_ratio,
                provider="upload",
                model_used=fname,
            )
            saved_items.append(GeneratedImageResponse.from_orm_model(record))
        except Exception as error:
            errors.append({"filename": fname, "message": str(error)})

    return {
        "post_id": post.id,
        "total_uploaded": len(saved_items),
        "images": saved_items,
        "errors": errors,
    }


@router.get("/post/{post_id}/zip")
def download_post_images_zip(
    post_id: int,
    style_contains: str | None = Query(default=None),
    include_caption_txt: bool = Query(default=True),
    db: Session = Depends(get_db),
):
    """
    Package a post's saved images (latest per slide, no Pillow re-rendering)
    plus optional `caption.txt` into a ready-to-post Instagram ZIP archive.
    """
    post = (
        db.query(GeneratedPost)
        .filter(GeneratedPost.id == post_id)
        .first()
    )
    if not post:
        raise HTTPException(
            status_code=404,
            detail=f"Post with ID {post_id} not found.",
        )

    query = db.query(GeneratedImage).filter(GeneratedImage.post_id == post_id)
    if style_contains:
        query = query.filter(GeneratedImage.style.ilike(f"%{style_contains}%"))

    rows = query.order_by(GeneratedImage.created_at.desc()).all()
    if not rows:
        raise HTTPException(
            status_code=404,
            detail="No saved images found for this post yet.",
        )

    # Keep the latest image per slide number, sorted Cover -> 01 -> 02 ...
    latest_by_slide: dict[int, GeneratedImage] = {}
    for row in rows:
        key = row.slide_number if row.slide_number is not None else 999
        if key not in latest_by_slide:
            latest_by_slide[key] = row

    slug = slugify_filename(post.topic)
    media_root = get_media_root()
    entries: list[tuple[str, bytes]] = []

    for slide_num in sorted(latest_by_slide.keys()):
        record = latest_by_slide[slide_num]
        file_path = (media_root / record.image_path).resolve()
        try:
            file_path.relative_to(media_root)
        except ValueError:
            continue
        if not file_path.is_file():
            continue
        label = "cover" if slide_num == 0 else f"slide_{slide_num:02d}"
        entries.append((f"{slug}_{label}.png", file_path.read_bytes()))

    if not entries:
        raise HTTPException(
            status_code=404,
            detail="Image files could not be read from disk.",
        )

    if include_caption_txt:
        caption_txt = build_caption_text(
            title=post.title,
            caption=post.caption,
            call_to_action=post.call_to_action,
            hashtags=post.hashtags or [],
        )
        entries.append(("caption.txt", caption_txt.encode("utf-8")))

    zip_bytes = create_carousel_zip(entries)
    filename = f"{slug}_posters.zip"
    return Response(
        content=zip_bytes,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/", response_model=list[GeneratedImageResponse])
def list_images(
    db: Session = Depends(get_db),
    post_id: int | None = None,
    slide_number: int | None = None,
    provider: str | None = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
):
    """List saved generated image assets with optional filters."""
    query = db.query(GeneratedImage)

    if post_id is not None:
        query = query.filter(GeneratedImage.post_id == post_id)
    if slide_number is not None:
        query = query.filter(GeneratedImage.slide_number == slide_number)
    if provider:
        query = query.filter(GeneratedImage.provider == provider.lower())

    rows = (
        query
        .order_by(GeneratedImage.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return [GeneratedImageResponse.from_orm_model(row) for row in rows]


@router.get("/{image_id}", response_model=GeneratedImageResponse)
def get_image_by_id(
    image_id: int,
    db: Session = Depends(get_db),
):
    """Retrieve metadata for a single generated image."""
    record = (
        db.query(GeneratedImage)
        .filter(GeneratedImage.id == image_id)
        .first()
    )
    if not record:
        raise HTTPException(
            status_code=404,
            detail=f"Image with ID {image_id} not found.",
        )
    return GeneratedImageResponse.from_orm_model(record)


@router.delete("/{image_id}")
def delete_image(
    image_id: int,
    db: Session = Depends(get_db),
):
    """Delete an image metadata row and remove the underlying file from storage."""
    record = (
        db.query(GeneratedImage)
        .filter(GeneratedImage.id == image_id)
        .first()
    )
    if not record:
        raise HTTPException(
            status_code=404,
            detail=f"Image with ID {image_id} not found.",
        )

    image_path = record.image_path

    try:
        db.delete(record)
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Failed to delete image metadata.",
        )

    file_removed = delete_image_file(image_path)

    return {
        "message": "Image deleted successfully",
        "image_id": image_id,
        "file_removed": file_removed,
    }
