from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.niche import TopicStatus

TopicBatchSize = Literal[10, 20, 30, 50]
AIProviderName = Literal["openai", "gemini"]


class GeneratedTopicsList(BaseModel):
    """Structured output schema returned by OpenAI / Gemini when generating topics."""

    topics: list[str]


class NicheCreate(BaseModel):

    name: str = Field(min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=1000)

    model_config = ConfigDict(extra="forbid")


class NicheUpdate(BaseModel):

    name: str | None = Field(default=None, min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=1000)

    model_config = ConfigDict(extra="forbid")


class NicheResponse(BaseModel):

    id: int
    name: str
    description: str | None = None
    total_topics: int = 0
    unused_topics: int = 0
    used_topics: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TopicResponse(BaseModel):

    id: int
    niche_id: int
    title: str
    status: TopicStatus
    generated_post_id: int | None = None
    created_at: datetime
    used_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class GenerateTopicsRequest(BaseModel):

    count: TopicBatchSize = 20
    provider: AIProviderName | None = None
    replace_unused: bool = False

    model_config = ConfigDict(extra="forbid")


class GenerateTopicsResponse(BaseModel):

    niche_id: int
    niche_name: str
    requested_count: int
    created_count: int
    skipped_duplicates: int
    topics: list[TopicResponse]
