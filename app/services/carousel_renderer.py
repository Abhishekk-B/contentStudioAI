"""
Reusable Pillow Carousel Design Renderer.

Renders crisp, high-resolution Instagram carousel slides (1080x1080, 1080x1350,
1080x1920) with 7 design templates, word-wrapping, automatic font sizing,
safe margins, branding, page numbers, decorative elements, and optional AI
background imagery with readability scrim overlays.
"""

import io
import logging
import uuid
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from app.services.image_storage import get_media_root

logger = logging.getLogger(__name__)

# Supported Instagram export dimensions
FORMAT_DIMENSIONS: dict[str, tuple[int, int]] = {
    "1:1": (1080, 1080),
    "4:5": (1080, 1350),
    "9:16": (1080, 1920),
}

# Cross-platform font registry (prefers crisp Windows TTFs installed locally)
FONT_REGISTRY: dict[str, dict[str, Any]] = {
    "modern_sans": {
        "label": "Modern Sans (Segoe UI)",
        "regular": ["C:/Windows/Fonts/segoeui.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"],
        "bold": ["C:/Windows/Fonts/segoeuib.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"],
    },
    "geometric": {
        "label": "Geometric (Bahnschrift)",
        "regular": [
            "C:/Windows/Fonts/bahnschrift.ttf",
            "C:/Windows/Fonts/arial.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        ],
        "bold": [
            "C:/Windows/Fonts/bahnschrift.ttf",
            "C:/Windows/Fonts/arialbd.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        ],
    },
    "editorial_serif": {
        "label": "Editorial Serif (Georgia)",
        "regular": ["C:/Windows/Fonts/georgia.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"],
        "bold": ["C:/Windows/Fonts/georgiab.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"],
    },
    "tech_mono": {
        "label": "Tech Mono (Consolas)",
        "regular": ["C:/Windows/Fonts/consola.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"],
        "bold": ["C:/Windows/Fonts/consolab.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"],
    },
    "classic_sans": {
        "label": "Classic Sans (Arial)",
        "regular": ["C:/Windows/Fonts/arial.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"],
        "bold": ["C:/Windows/Fonts/arialbd.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"],
    },
    "clean_display": {
        "label": "Clean Display (Trebuchet)",
        "regular": [
            "C:/Windows/Fonts/trebuc.ttf",
            "C:/Windows/Fonts/segoeui.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        ],
        "bold": [
            "C:/Windows/Fonts/trebucbd.ttf",
            "C:/Windows/Fonts/segoeuib.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        ],
    },
}

# 7 Reusable Design Templates
TEMPLATE_PRESETS: dict[str, dict[str, Any]] = {
    "minimal": {
        "id": "minimal",
        "name": "Minimal",
        "description": "Clean light editorial canvas with generous whitespace and subtle hairline rules.",
        "bg": "#F8F9FB",
        "bg_end": "#EEF1F6",
        "text": "#0F172A",
        "muted": "#475569",
        "accent": "#6D28D9",
        "default_font": "modern_sans",
        "is_dark": False,
        "decor": "hairline",
    },
    "modern": {
        "id": "modern",
        "name": "Modern",
        "description": "Sleek dark slate card with vibrant violet accents and rounded pill indicators.",
        "bg": "#11131C",
        "bg_end": "#1B1E2E",
        "text": "#F8FAFC",
        "muted": "#CBD5E1",
        "accent": "#8B5CF6",
        "default_font": "geometric",
        "is_dark": True,
        "decor": "accent_bar",
    },
    "dark_tech": {
        "id": "dark_tech",
        "name": "Dark Technology",
        "description": "Developer-focused midnight grid with glowing violet orb and crisp mono labels.",
        "bg": "#090B12",
        "bg_end": "#131628",
        "text": "#F4F5F8",
        "muted": "#A6B0C6",
        "accent": "#A78BFA",
        "default_font": "modern_sans",
        "is_dark": True,
        "decor": "tech_grid",
    },
    "gradient": {
        "id": "gradient",
        "name": "Gradient",
        "description": "Rich diagonal violet-to-magenta studio gradient with crisp white typography.",
        "bg": "#3B0764",
        "bg_end": "#9D174D",
        "text": "#FFFFFF",
        "muted": "#F3E8FF",
        "accent": "#F9A8D4",
        "default_font": "clean_display",
        "is_dark": True,
        "decor": "soft_glow",
    },
    "editorial": {
        "id": "editorial",
        "name": "Editorial",
        "description": "Warm magazine-inspired cream canvas with Georgia serif headings and classic rules.",
        "bg": "#F7F3EB",
        "bg_end": "#EDE6D8",
        "text": "#1C1917",
        "muted": "#57534E",
        "accent": "#B45309",
        "default_font": "editorial_serif",
        "is_dark": False,
        "decor": "editorial_frame",
    },
    "professional": {
        "id": "professional",
        "name": "Professional",
        "description": "Crisp executive navy layout with vertical accent stripe and balanced hierarchy.",
        "bg": "#0B192C",
        "bg_end": "#132B47",
        "text": "#F8FAFC",
        "muted": "#B8CCE0",
        "accent": "#38BDF8",
        "default_font": "classic_sans",
        "is_dark": True,
        "decor": "side_stripe",
    },
    "infographic": {
        "id": "infographic",
        "name": "Educational Infographic",
        "description": "Structured content card with numbered badge and bottom carousel progress bar.",
        "bg": "#0D111A",
        "bg_end": "#162033",
        "text": "#F8FAFC",
        "muted": "#CBD5E1",
        "accent": "#34D399",
        "default_font": "geometric",
        "is_dark": True,
        "decor": "card_badge",
    },
}


def hex_to_rgb(value: str, fallback: tuple[int, int, int] = (15, 23, 42)) -> tuple[int, int, int]:
    try:
        h = value.strip().lstrip("#")
        if len(h) == 6:
            return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))  # type: ignore[return-value]
    except Exception:
        pass
    return fallback


def load_font(font_key: str, size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    spec = FONT_REGISTRY.get(font_key, FONT_REGISTRY["modern_sans"])
    candidates = spec["bold"] if bold else spec["regular"]
    for path in candidates:
        if Path(path).is_file():
            try:
                return ImageFont.truetype(path, size=size)
            except OSError:
                continue
    return ImageFont.load_default()


def create_diagonal_gradient(
    size: tuple[int, int],
    color_start: tuple[int, int, int],
    color_end: tuple[int, int, int],
) -> Image.Image:
    """Fast smooth diagonal gradient using low-res interpolation upscaled with BICUBIC."""
    w, h = size
    small_w, small_h = 128, max(128, int(128 * h / w))
    grad = Image.new("RGB", (small_w, small_h))
    px = grad.load()
    for y in range(small_h):
        ty = y / max(1, small_h - 1)
        for x in range(small_w):
            tx = x / max(1, small_w - 1)
            t = 0.55 * ty + 0.45 * tx
            r = int(color_start[0] + (color_end[0] - color_start[0]) * t)
            g = int(color_start[1] + (color_end[1] - color_start[1]) * t)
            b = int(color_start[2] + (color_end[2] - color_start[2]) * t)
            px[x, y] = (r, g, b)
    return grad.resize(size, Image.Resampling.BICUBIC)


def cover_crop_image(source: Image.Image, target_size: tuple[int, int]) -> Image.Image:
    """Resize and center-crop an image to fill target_size without distortion."""
    target_w, target_h = target_size
    src_w, src_h = source.size
    target_ratio = target_w / target_h
    src_ratio = src_w / src_h

    if src_ratio > target_ratio:
        new_h = target_h
        new_w = int(new_h * src_ratio)
    else:
        new_w = target_w
        new_h = int(new_w / src_ratio)

    resized = source.convert("RGB").resize((new_w, new_h), Image.Resampling.LANCZOS)
    left = (new_w - target_w) // 2
    top = (new_h - target_h) // 2
    return resized.crop((left, top, left + target_w, top + target_h))


def wrap_text(
    draw: ImageDraw.ImageDraw,
    text: str,
    font: ImageFont.FreeTypeFont | ImageFont.ImageFont,
    max_width: int,
) -> list[str]:
    """Word-wrap text accurately using Pillow bounding-box measurements."""
    if not text:
        return []
    lines: list[str] = []
    for paragraph in text.splitlines():
        words = paragraph.split()
        if not words:
            lines.append("")
            continue
        current = words[0]
        for word in words[1:]:
            candidate = f"{current} {word}"
            bbox = draw.textbbox((0, 0), candidate, font=font)
            if bbox[2] - bbox[0] <= max_width:
                current = candidate
            else:
                lines.append(current)
                current = word
        lines.append(current)
    return lines


def fit_text_block(
    draw: ImageDraw.ImageDraw,
    text: str,
    font_key: str,
    bold: bool,
    start_size: int,
    min_size: int,
    max_width: int,
    max_height: int,
    line_spacing_ratio: float = 1.24,
) -> tuple[Any, list[str], int]:
    """Shrink font size gracefully until text wraps cleanly within (max_width, max_height)."""
    size = start_size
    while size >= min_size:
        font = load_font(font_key, size, bold=bold)
        lines = wrap_text(draw, text, font, max_width)
        line_h = int(size * line_spacing_ratio)
        total_h = len(lines) * line_h
        if total_h <= max_height:
            return font, lines, line_h
        size -= 4

    font = load_font(font_key, min_size, bold=bold)
    lines = wrap_text(draw, text, font, max_width)
    return font, lines, int(min_size * line_spacing_ratio)


def _draw_glow_orb(
    canvas: Image.Image,
    center: tuple[int, int],
    radius: int,
    color_rgb: tuple[int, int, int],
    alpha: int = 90,
) -> None:
    overlay = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)
    cx, cy = center
    odraw.ellipse(
        (cx - radius, cy - radius, cx + radius, cy + radius),
        fill=(*color_rgb, alpha),
    )
    blurred = overlay.filter(ImageFilter.GaussianBlur(radius=max(24, radius // 2)))
    canvas.alpha_composite(blurred)


def _apply_template_decor(
    canvas: Image.Image,
    decor: str,
    accent_rgb: tuple[int, int, int],
    is_dark: bool,
    padding: int,
) -> None:
    w, h = canvas.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)

    subtle_line = (255, 255, 255, 22) if is_dark else (15, 23, 42, 20)

    if decor == "tech_grid":
        step = 64
        for x in range(0, w, step):
            d.line([(x, 0), (x, h)], fill=(255, 255, 255, 11), width=1)
        for y in range(0, h, step):
            d.line([(0, y), (w, y)], fill=(255, 255, 255, 11), width=1)
        canvas.alpha_composite(overlay)
        _draw_glow_orb(canvas, (w - 140, 140), 260, accent_rgb, alpha=68)
        _draw_glow_orb(canvas, (120, h - 140), 220, (56, 189, 248), alpha=36)
        return

    if decor == "soft_glow":
        _draw_glow_orb(canvas, (w - 180, 220), 300, (255, 255, 255), alpha=45)
        _draw_glow_orb(canvas, (180, h - 220), 260, accent_rgb, alpha=55)
        return

    if decor == "hairline":
        d.line([(padding, padding + 76), (w - padding, padding + 76)], fill=subtle_line, width=2)
        d.line([(padding, h - padding - 76), (w - padding, h - padding - 76)], fill=subtle_line, width=2)
        d.rectangle([padding, padding + 74, padding + 92, padding + 80], fill=(*accent_rgb, 255))

    elif decor == "accent_bar":
        _draw_glow_orb(canvas, (w - 120, 160), 240, accent_rgb, alpha=52)
        d.rounded_rectangle(
            [padding, padding + 94, padding + 84, padding + 104],
            radius=5,
            fill=(*accent_rgb, 255),
        )

    elif decor == "editorial_frame":
        inset = max(24, padding // 2)
        d.rectangle([inset, inset, w - inset, h - inset], outline=(*accent_rgb, 80), width=2)
        d.line([(padding, padding + 72), (w - padding, padding + 72)], fill=(*accent_rgb, 110), width=2)
        d.line([(padding, h - padding - 72), (w - padding, h - padding - 72)], fill=(*accent_rgb, 110), width=2)

    elif decor == "side_stripe":
        d.rectangle([0, 0, 18, h], fill=(*accent_rgb, 255))
        d.line([(padding, h - padding - 76), (w - padding, h - padding - 76)], fill=subtle_line, width=2)

    elif decor == "card_badge":
        card_top = padding + 92
        card_bottom = h - padding - 96
        d.rounded_rectangle(
            [padding - 20, card_top, w - padding + 20, card_bottom],
            radius=32,
            fill=(255, 255, 255, 14),
            outline=(255, 255, 255, 34),
            width=2,
        )

    canvas.alpha_composite(overlay)


def render_carousel_slide(
    *,
    heading: str,
    content: str,
    slide_number: int = 1,
    total_slides: int = 6,
    template_id: str = "dark_tech",
    canvas_format: str = "4:5",
    font_key: str = "modern_sans",
    text_align: str = "left",
    background_mode: str = "template",
    background_color: str | None = None,
    gradient_end_color: str | None = None,
    text_color: str | None = None,
    accent_color: str | None = None,
    brand_handle: str = "@contentstudio.ai",
    logo_placement: str = "top-left",
    padding: int = 84,
    show_page_number: bool = True,
    show_text_overlay: bool = True,
    subtitle_label: str | None = None,
    background_image_path: str | None = None,
    overlay_opacity: float = 0.62,
    is_cover: bool = False,
) -> tuple[bytes, int, int, bool]:
    """
    Render a single Instagram carousel slide to PNG bytes.

    Returns:
        (png_bytes, width, height, used_ai_background)
    """
    preset = TEMPLATE_PRESETS.get(template_id, TEMPLATE_PRESETS["dark_tech"])
    size = FORMAT_DIMENSIONS.get(canvas_format, (1080, 1350))
    w, h = size

    is_dark = bool(preset["is_dark"])
    bg_rgb = hex_to_rgb(background_color or preset["bg"])
    bg_end_rgb = hex_to_rgb(gradient_end_color or preset["bg_end"])
    accent_rgb = hex_to_rgb(accent_color or preset["accent"])

    used_ai_background = False

    # 1. Build background canvas
    if background_image_path and Path(background_image_path).is_file():
        with Image.open(background_image_path) as bg_img:
            base = cover_crop_image(bg_img, size).convert("RGBA")
        used_ai_background = True
        # When show_text_overlay is False (finished poster already has text!),
        # return the clean cropped poster with zero scrim and zero duplicate text.
        if not show_text_overlay:
            buf = io.BytesIO()
            base.convert("RGB").save(buf, format="PNG", optimize=True)
            return buf.getvalue(), w, h, True
        # Readability scrim overlay so overlaid text always stays sharp
        scrim_alpha = int(max(0.0, min(0.92, overlay_opacity)) * 255)
        scrim_rgb = (8, 10, 16) if is_dark or not text_color else (255, 255, 255)
        scrim = Image.new("RGBA", size, (*scrim_rgb, scrim_alpha))
        base.alpha_composite(scrim)
        is_dark = True if not background_color else is_dark
    elif background_mode == "solid":
        base = Image.new("RGBA", size, (*bg_rgb, 255))
    elif background_mode == "gradient":
        base = create_diagonal_gradient(size, bg_rgb, bg_end_rgb).convert("RGBA")
    else:
        base = create_diagonal_gradient(size, bg_rgb, bg_end_rgb).convert("RGBA")

    # Apply decorative layer
    _apply_template_decor(
        base,
        preset["decor"],
        accent_rgb,
        is_dark=is_dark,
        padding=padding,
    )

    if not show_text_overlay:
        buf = io.BytesIO()
        base.convert("RGB").save(buf, format="PNG", optimize=True)
        return buf.getvalue(), w, h, used_ai_background

    draw = ImageDraw.Draw(base)

    # Resolve text colors
    fg_rgb = hex_to_rgb(text_color or preset["text"])
    if used_ai_background and not text_color and not preset["is_dark"]:
        fg_rgb = (248, 250, 252)
    muted_rgb = hex_to_rgb(preset["muted"])
    if used_ai_background and not preset["is_dark"]:
        muted_rgb = (226, 232, 240)

    # 2. Brand Handle & Page Number (header/footer zones)
    brand_font = load_font(font_key, 26, bold=True)
    badge_font = load_font("tech_mono", 24, bold=True)

    header_y = padding
    footer_y = h - padding - 36

    if brand_handle:
        b_box = draw.textbbox((0, 0), brand_handle, font=brand_font)
        b_w = b_box[2] - b_box[0]
        if logo_placement == "top-left":
            bx, by = padding, header_y
        elif logo_placement == "top-right":
            bx, by = w - padding - b_w, header_y
        elif logo_placement == "bottom-left":
            bx, by = padding, footer_y
        else:
            bx, by = w - padding - b_w, footer_y

        draw.text((bx, by), brand_handle, font=brand_font, fill=(*fg_rgb, 215))

    if show_page_number:
        page_label = (
            "COVER"
            if is_cover
            else f"{slide_number:02d} / {max(slide_number, total_slides):02d}"
        )
        p_box = draw.textbbox((0, 0), page_label, font=badge_font)
        p_w = p_box[2] - p_box[0]
        p_h = p_box[3] - p_box[1]
        pill_pad_x, pill_pad_y = 20, 10
        pill_w = p_w + pill_pad_x * 2
        pill_h = p_h + pill_pad_y * 2

        # Place page pill on the opposite side of the top bar
        px = w - padding - pill_w if logo_placement != "top-right" else padding
        py = header_y - 4

        pill_overlay = Image.new("RGBA", size, (0, 0, 0, 0))
        pd = ImageDraw.Draw(pill_overlay)
        pd.rounded_rectangle(
            [px, py, px + pill_w, py + pill_h],
            radius=pill_h // 2,
            fill=(*accent_rgb, 42),
            outline=(*accent_rgb, 145),
            width=2,
        )
        base.alpha_composite(pill_overlay)
        draw = ImageDraw.Draw(base)
        # Subtract exact font bounding-box origin so pill text centers perfectly on every font
        text_x = px + (pill_w - p_w) // 2 - p_box[0]
        text_y = py + (pill_h - p_h) // 2 - p_box[1]
        draw.text((text_x, text_y), page_label, font=badge_font, fill=(*fg_rgb, 245))

    # 3. Main Content Safe Zone
    content_left = padding + (22 if preset["decor"] == "card_badge" else 0)
    content_width = w - content_left * 2
    content_top = padding + 165
    content_bottom = h - padding - 135
    available_h = max(220, content_bottom - content_top)

    # Optional pill / eyebrow label (e.g., Infographic badge or topic tag)
    eyebrow_text = subtitle_label or (
        f"KEY TAKEAWAY #{slide_number}" if preset["decor"] == "card_badge" and not is_cover else None
    )
    eyebrow_font = load_font("tech_mono", 22, bold=True) if eyebrow_text else None
    eyebrow_offset = 54 if eyebrow_text else 0

    # Auto-fit heading & description nicely inside safe margins
    heading_start = 84 if is_cover else 70
    if canvas_format == "1:1":
        heading_start -= 8
    heading_max_h = int((available_h - eyebrow_offset) * (0.62 if is_cover else 0.44))
    body_max_h = int((available_h - eyebrow_offset) * (0.34 if is_cover else 0.48))

    heading_font, heading_lines, heading_lh = fit_text_block(
        draw,
        heading.strip(),
        font_key=font_key,
        bold=True,
        start_size=heading_start,
        min_size=36,
        max_width=content_width,
        max_height=heading_max_h,
        line_spacing_ratio=1.18,
    )

    body_font, body_lines, body_lh = fit_text_block(
        draw,
        content.strip(),
        font_key=font_key,
        bold=False,
        start_size=38 if canvas_format != "1:1" else 34,
        min_size=24,
        max_width=content_width,
        max_height=body_max_h,
        line_spacing_ratio=1.36,
    )

    gap_between = 44
    total_text_h = (
        eyebrow_offset
        + len(heading_lines) * heading_lh
        + (gap_between if body_lines else 0)
        + len(body_lines) * body_lh
    )

    # Vertically center entire block (eyebrow + heading + divider + body) inside safe zone
    cursor_y = content_top + max(0, (available_h - total_text_h) // 2)

    if eyebrow_text and eyebrow_font:
        eyebrow_upper = eyebrow_text.upper()
        eb = draw.textbbox((0, 0), eyebrow_upper, font=eyebrow_font)
        eb_w = eb[2] - eb[0]
        if text_align == "center":
            ex = content_left + (content_width - eb_w) // 2 - eb[0]
        elif text_align == "right":
            ex = content_left + content_width - eb_w - eb[0]
        else:
            ex = content_left - eb[0]
        draw.text((ex, cursor_y), eyebrow_upper, font=eyebrow_font, fill=(*accent_rgb, 255))
        cursor_y += eyebrow_offset

    # Draw heading lines (compensating for font bbox left bearing so left/center/right align crisply)
    for line in heading_lines:
        box = draw.textbbox((0, 0), line, font=heading_font)
        lw = box[2] - box[0]
        if text_align == "center":
            lx = content_left + (content_width - lw) // 2 - box[0]
        elif text_align == "right":
            lx = content_left + content_width - lw - box[0]
        else:
            lx = content_left - box[0]
        draw.text((lx, cursor_y), line, font=heading_font, fill=(*fg_rgb, 255))
        cursor_y += heading_lh

    # Small accent divider rule between heading and body
    if body_lines:
        rule_y = cursor_y + 14
        rule_w = 88
        if text_align == "center":
            rx = content_left + (content_width - rule_w) // 2
        elif text_align == "right":
            rx = content_left + content_width - rule_w
        else:
            rx = content_left
        draw.rounded_rectangle(
            [rx, rule_y, rx + rule_w, rule_y + 6],
            radius=3,
            fill=(*accent_rgb, 255),
        )
        cursor_y += gap_between

    # Draw body lines
    for line in body_lines:
        if line == "":
            cursor_y += body_lh // 2
            continue
        box = draw.textbbox((0, 0), line, font=body_font)
        lw = box[2] - box[0]
        if text_align == "center":
            lx = content_left + (content_width - lw) // 2 - box[0]
        elif text_align == "right":
            lx = content_left + content_width - lw - box[0]
        else:
            lx = content_left - box[0]
        draw.text((lx, cursor_y), line, font=body_font, fill=(*muted_rgb, 245))
        cursor_y += body_lh

    # 4. Bottom progress dots / bar + swipe indicator
    progress_y = h - padding - 18
    if total_slides > 1 and not is_cover:
        bar_h = 8
        total_bar_w = min(280, content_width // 2)
        filled_w = int(total_bar_w * (slide_number / max(1, total_slides)))
        bar_x = content_left if logo_placement != "bottom-left" else w - padding - total_bar_w
        draw.rounded_rectangle(
            [bar_x, progress_y, bar_x + total_bar_w, progress_y + bar_h],
            radius=4,
            fill=(*fg_rgb, 45),
        )
        draw.rounded_rectangle(
            [bar_x, progress_y, bar_x + max(16, filled_w), progress_y + bar_h],
            radius=4,
            fill=(*accent_rgb, 255),
        )

    if not is_cover and slide_number < total_slides:
        swipe_font = load_font("tech_mono", 22, bold=True)
        swipe_text = "SWIPE ->"
        sw_box = draw.textbbox((0, 0), swipe_text, font=swipe_font)
        sw_w = sw_box[2] - sw_box[0]
        sw_x = w - padding - sw_w if logo_placement != "bottom-right" else padding
        draw.text((sw_x, progress_y - 10), swipe_text, font=swipe_font, fill=(*accent_rgb, 235))

    # Encode high-resolution PNG
    buf = io.BytesIO()
    base.convert("RGB").save(buf, format="PNG", optimize=True)
    return buf.getvalue(), w, h, used_ai_background


def save_rendered_slide(
    png_bytes: bytes,
    *,
    post_id: int | None,
    slide_number: int,
    slug: str = "carousel",
) -> str:
    """Save rendered PNG into organized `media/rendered/...` storage."""
    media_root = get_media_root()
    if post_id is not None:
        folder = media_root / "rendered" / f"post_{post_id}"
    else:
        folder = media_root / "rendered" / "preview"
    folder.mkdir(parents=True, exist_ok=True)

    safe_slug = "".join(ch if ch.isalnum() or ch == "_" else "_" for ch in slug.lower()).strip("_")
    safe_slug = (safe_slug[:40] or "carousel").strip("_")
    token = uuid.uuid4().hex[:6]
    filename = f"{safe_slug}_slide_{slide_number:02d}_{token}.png"
    target = folder / filename
    target.write_bytes(png_bytes)

    return target.relative_to(media_root).as_posix()
