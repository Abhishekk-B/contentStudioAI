from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class ReelPrompt(Base):

    __tablename__ = "reel_prompts"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    original_post_id: Mapped[int | None] = mapped_column(
        ForeignKey("generated_posts.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    topic: Mapped[str] = mapped_column(String(255), nullable=False, index=True)

    prompt: Mapped[str] = mapped_column(Text, nullable=False)

    duration: Mapped[int] = mapped_column(Integer, nullable=False, default=30)

    visual_style: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="Tech/Developer",
    )

    language: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="English",
    )

    aspect_ratio: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="9:16",
    )

    provider_used: Mapped[str] = mapped_column(String(30), nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        server_default=text("NOW()"),
        nullable=False,
    )

    original_post: Mapped["GeneratedPost | None"] = relationship(  # noqa: F821
        "GeneratedPost",
        back_populates="reel_prompts",
    )
