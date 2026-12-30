import enum
from datetime import datetime, timezone

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class TopicStatus(str, enum.Enum):
    UNUSED = "unused"
    USED = "used"


class Niche(Base):

    __tablename__ = "niches"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    name: Mapped[str] = mapped_column(
        String(100),
        unique=True,
        nullable=False,
        index=True,
    )

    description: Mapped[str | None] = mapped_column(Text, nullable=True)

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

    topics: Mapped[list["Topic"]] = relationship(
        "Topic",
        back_populates="niche",
        cascade="all, delete-orphan",
    )


class Topic(Base):

    __tablename__ = "topics"
    __table_args__ = (
        UniqueConstraint("niche_id", "title", name="uq_topic_niche_title"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    niche_id: Mapped[int] = mapped_column(
        ForeignKey("niches.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    title: Mapped[str] = mapped_column(String(255), nullable=False)

    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default=TopicStatus.UNUSED.value,
        server_default=TopicStatus.UNUSED.value,
        index=True,
    )

    generated_post_id: Mapped[int | None] = mapped_column(
        ForeignKey("generated_posts.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    used_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    niche: Mapped["Niche"] = relationship("Niche", back_populates="topics")
