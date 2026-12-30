"""
Export utilities for packaging rendered Instagram carousel slides as
high-quality PNG, JPG, or sequenced ZIP archives.
"""

import io
import re
import zipfile

from PIL import Image


def slugify_filename(text: str, fallback: str = "instagram_carousel") -> str:
    """Convert a topic/title into a safe lowercase filename slug."""
    cleaned = re.sub(r"[^a-zA-Z0-9]+", "_", (text or "").lower()).strip("_")
    return cleaned[:48] or fallback


def png_bytes_to_jpg(png_bytes: bytes, quality: int = 95) -> bytes:
    """Convert high-resolution PNG bytes to crisp RGB JPEG."""
    with Image.open(io.BytesIO(png_bytes)) as img:
        rgb = img.convert("RGB")
        buf = io.BytesIO()
        # subsampling=0 (4:4:4) preserves crisp text edges in JPEG
        rgb.save(
            buf,
            format="JPEG",
            quality=quality,
            subsampling=0,
            optimize=True,
        )
        return buf.getvalue()


def build_caption_text(
    *,
    title: str,
    caption: str,
    call_to_action: str,
    hashtags: list[str],
) -> str:
    tags = " ".join(
        tag if tag.startswith("#") else f"#{tag}"
        for tag in (hashtags or [])
        if tag and tag.strip()
    )
    parts = [
        title.strip(),
        "",
        (caption or "").strip(),
    ]
    if call_to_action and call_to_action.strip():
        parts.extend(["", call_to_action.strip()])
    if tags:
        parts.extend(["", tags])
    return "\n".join(parts).strip() + "\n"


def create_carousel_zip(entries: list[tuple[str, bytes]]) -> bytes:
    """Bundle ordered (filename, bytes) entries into an in-memory ZIP archive."""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
        for filename, payload in entries:
            zf.writestr(filename, payload)
    return buf.getvalue()
