from datetime import datetime, timezone

from sqlalchemy import (
    String,
    Text,
    Integer,
    DateTime,
    ForeignKey,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class GeneratedImage(Base):

    __tablename__ = "generated_images"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )

    post_id: Mapped[int | None] = mapped_column(
        ForeignKey("generated_posts.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    # 0 = cover image, 1..N = carousel slide number, NULL = standalone image
    slide_number: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
        index=True,
    )

    # Relative POSIX path inside MEDIA_DIR (e.g. generated/post_4/slide_01_abcd1234.png)
    image_path: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
    )

    image_prompt: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )

    style: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    aspect_ratio: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="4:5",
    )

    provider: Mapped[str] = mapped_column(
        String(30),
        nullable=False,
    )

    model_used: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    width: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    height: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
