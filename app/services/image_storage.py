"""
Organized filesystem storage helper for generated visual assets.
Saves validated PNG images under `<MEDIA_DIR>/generated/...` and returns
normalized relative POSIX paths plus actual pixel dimensions.
"""

import io
import logging
import uuid
from pathlib import Path

from PIL import Image

from app.config import settings

logger = logging.getLogger(__name__)


def get_media_root() -> Path:
    root = Path(settings.MEDIA_DIR).resolve()
    root.mkdir(parents=True, exist_ok=True)
    return root


def save_generated_image_bytes(
    image_bytes: bytes,
    post_id: int | None = None,
    slide_number: int | None = None,
) -> tuple[str, int, int]:
    """
    Validate and save image bytes as a high-quality PNG in organized storage.

    Returns:
        (relative_posix_path, width, height)
    """
    media_root = get_media_root()

    if post_id is not None:
        folder = media_root / "generated" / f"post_{post_id}"
    else:
        folder = media_root / "generated" / "standalone"

    folder.mkdir(parents=True, exist_ok=True)

    token = uuid.uuid4().hex[:10]
    if slide_number == 0:
        filename = f"cover_{token}.png"
    elif slide_number is not None:
        filename = f"slide_{slide_number:02d}_{token}.png"
    else:
        filename = f"asset_{token}.png"

    target_path = folder / filename

    # Open with Pillow to verify integrity, normalize mode, and read true dimensions
    with Image.open(io.BytesIO(image_bytes)) as img:
        if img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGB")
        width, height = img.size
        img.save(target_path, format="PNG", optimize=True)

    relative_path = target_path.relative_to(media_root).as_posix()
    logger.info(
        "Saved generated image: %s (%dx%d)",
        relative_path,
        width,
        height,
    )
    return relative_path, width, height


def delete_image_file(relative_path: str) -> bool:
    """Safely delete an image file inside MEDIA_DIR (prevents path traversal)."""
    if not relative_path:
        return False

    media_root = get_media_root()
    candidate = (media_root / relative_path).resolve()

    try:
        candidate.relative_to(media_root)
    except ValueError:
        logger.warning("Refused to delete path outside MEDIA_DIR: %s", relative_path)
        return False

    if candidate.is_file():
        candidate.unlink()
        logger.info("Deleted image file: %s", relative_path)
        return True

    return False
