import enum
from datetime import datetime, timezone

from sqlalchemy import (
    String,
    Text,
    DateTime,
    JSON,
    text,
)

from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class PostStatus(str, enum.Enum):
    DRAFT = "draft"
    APPROVED = "approved"
    SCHEDULED = "scheduled"
    PUBLISHED = "published"
    FAILED = "failed"


class GeneratedPost(Base):

    __tablename__ = "generated_posts"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True
    )

    topic: Mapped[str] = mapped_column(
        String(255),
        nullable=False
    )

    title: Mapped[str] = mapped_column(
        String(255),
        nullable=False
    )

    hook: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )

    slides: Mapped[list] = mapped_column(
        JSON,
        nullable=False
    )

    caption: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )

    hashtags: Mapped[list] = mapped_column(
        JSON,
        nullable=False
    )

    call_to_action: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )

    image_style: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )

    provider_used: Mapped[str] = mapped_column(
        String(30),
        nullable=False
    )

    niche: Mapped[str] = mapped_column(
        String(100),
        nullable=False
    )

    audience: Mapped[str] = mapped_column(
        String(255),
        nullable=False
    )

    # Content lifecycle & scheduling foundation
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default=PostStatus.DRAFT.value,
        server_default=PostStatus.DRAFT.value,
        index=True
    )

    scheduled_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
        index=True
    )

    published_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True
    )

    publish_error: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        server_default=text("NOW()"),
        nullable=False
    )

    reel_prompts: Mapped[list["ReelPrompt"]] = relationship(  # noqa: F821
        "ReelPrompt",
        back_populates="original_post",
        passive_deletes=True,
    )
