import logging
import re

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.niche import Niche, Topic, TopicStatus
from app.schemas.niche import (
    GenerateTopicsRequest,
    GenerateTopicsResponse,
    NicheCreate,
    NicheResponse,
    NicheUpdate,
    TopicResponse,
)
from app.services.gemini_service import AIServiceError
from app.services.topic_generator import generate_unique_topics

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/v1/niches",
    tags=["Niche & Topic Management"],
)


def _normalize_topic_title(raw: str) -> str:
    cleaned = re.sub(r"^\s*\d+[\.\)\-:]\s*", "", (raw or "").strip())
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" \"'")
    return cleaned[:255]


def _serialize_niche(db: Session, niche: Niche) -> NicheResponse:
    counts = (
        db.query(Topic.status, func.count(Topic.id))
        .filter(Topic.niche_id == niche.id)
        .group_by(Topic.status)
        .all()
    )
    count_map = {status: cnt for status, cnt in counts}
    unused = int(count_map.get(TopicStatus.UNUSED.value, 0))
    used = int(count_map.get(TopicStatus.USED.value, 0))

    return NicheResponse(
        id=niche.id,
        name=niche.name,
        description=niche.description,
        total_topics=unused + used,
        unused_topics=unused,
        used_topics=used,
        created_at=niche.created_at,
        updated_at=niche.updated_at,
    )


@router.get("/", response_model=list[NicheResponse])
def list_niches(db: Session = Depends(get_db)):
    """Return all saved user niches with unused/used/total topic counts."""
    niches = db.query(Niche).order_by(Niche.name.asc()).all()
    return [_serialize_niche(db, niche) for niche in niches]


@router.post("/", response_model=NicheResponse)
def create_niche(request: NicheCreate, db: Session = Depends(get_db)):
    """Create a new niche (rejects duplicate names case-insensitively)."""
    clean_name = request.name.strip()
    existing = (
        db.query(Niche)
        .filter(func.lower(Niche.name) == clean_name.lower())
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=409,
            detail=f"Niche '{clean_name}' already exists.",
        )

    niche = Niche(
        name=clean_name,
        description=(request.description or "").strip() or None,
    )
    try:
        db.add(niche)
        db.commit()
        db.refresh(niche)
        return _serialize_niche(db, niche)
    except SQLAlchemyError:
        db.rollback()
        logger.exception("Failed to create niche")
        raise HTTPException(status_code=500, detail="Failed to create niche.")


@router.patch("/{niche_id}", response_model=NicheResponse)
def update_niche(
    niche_id: int,
    request: NicheUpdate,
    db: Session = Depends(get_db),
):
    """Update an existing niche's name or description."""
    niche = db.query(Niche).filter(Niche.id == niche_id).first()
    if not niche:
        raise HTTPException(
            status_code=404,
            detail=f"Niche with ID {niche_id} not found.",
        )

    data = request.model_dump(exclude_unset=True)
    if not data:
        raise HTTPException(status_code=400, detail="No fields provided for update.")

    if "name" in data and data["name"] is not None:
        clean_name = data["name"].strip()
        conflict = (
            db.query(Niche)
            .filter(
                func.lower(Niche.name) == clean_name.lower(),
                Niche.id != niche_id,
            )
            .first()
        )
        if conflict:
            raise HTTPException(
                status_code=409,
                detail=f"Another niche named '{clean_name}' already exists.",
            )
        niche.name = clean_name

    if "description" in data:
        niche.description = (data["description"] or "").strip() or None

    try:
        db.commit()
        db.refresh(niche)
        return _serialize_niche(db, niche)
    except SQLAlchemyError:
        db.rollback()
        logger.exception("Failed to update niche %s", niche_id)
        raise HTTPException(status_code=500, detail="Failed to update niche.")


@router.delete("/{niche_id}")
def delete_niche(niche_id: int, db: Session = Depends(get_db)):
    """Delete a niche and its associated topics (generated posts remain intact)."""
    niche = db.query(Niche).filter(Niche.id == niche_id).first()
    if not niche:
        raise HTTPException(
            status_code=404,
            detail=f"Niche with ID {niche_id} not found.",
        )

    try:
        db.delete(niche)
        db.commit()
        return {"message": "Niche deleted successfully", "niche_id": niche_id}
    except SQLAlchemyError:
        db.rollback()
        logger.exception("Failed to delete niche %s", niche_id)
        raise HTTPException(status_code=500, detail="Failed to delete niche.")


@router.get("/{niche_id}/topics", response_model=list[TopicResponse])
def list_niche_topics(
    niche_id: int,
    status: TopicStatus | None = Query(default=None),
    db: Session = Depends(get_db),
):
    """List saved topics for a niche, optionally filtered by status (unused/used)."""
    niche = db.query(Niche).filter(Niche.id == niche_id).first()
    if not niche:
        raise HTTPException(
            status_code=404,
            detail=f"Niche with ID {niche_id} not found.",
        )

    query = db.query(Topic).filter(Topic.niche_id == niche_id)
    if status is not None:
        query = query.filter(Topic.status == status.value)

    return query.order_by(Topic.status.asc(), Topic.created_at.desc()).all()


@router.post("/{niche_id}/topics/generate", response_model=GenerateTopicsResponse)
def generate_niche_topics(
    niche_id: int,
    request: GenerateTopicsRequest,
    db: Session = Depends(get_db),
):
    """
    Generate a batch of unique Instagram carousel topics (10, 20, 30, or 50)
    for a single niche using the existing OpenAI / Gemini integration.
    """
    niche = db.query(Niche).filter(Niche.id == niche_id).first()
    if not niche:
        raise HTTPException(
            status_code=404,
            detail=f"Niche with ID {niche_id} not found.",
        )

    # Preserve already-used topics always; optionally replace unused topics on regenerate
    existing_all = db.query(Topic).filter(Topic.niche_id == niche_id).all()
    if request.replace_unused:
        excluded_titles = [t.title for t in existing_all if t.status == TopicStatus.USED.value]
        seen_lower = {t.lower() for t in excluded_titles}
    else:
        excluded_titles = [t.title for t in existing_all]
        seen_lower = {t.lower() for t in excluded_titles}

    try:
        raw_topics = generate_unique_topics(
            niche_name=niche.name,
            niche_description=niche.description,
            count=request.count,
            existing_topics=excluded_titles,
            provider_name=request.provider,
        )
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except AIServiceError as error:
        raise HTTPException(status_code=error.status_code, detail=str(error))
    except RuntimeError as error:
        raise HTTPException(status_code=502, detail=str(error))

    new_records: list[Topic] = []
    skipped = 0

    for item in raw_topics:
        title = _normalize_topic_title(item)
        if len(title) < 4:
            continue
        key = title.lower()
        if key in seen_lower:
            skipped += 1
            continue
        seen_lower.add(key)
        new_records.append(
            Topic(
                niche_id=niche.id,
                title=title,
                status=TopicStatus.UNUSED.value,
            )
        )

    try:
        if request.replace_unused and new_records:
            (
                db.query(Topic)
                .filter(
                    Topic.niche_id == niche.id,
                    Topic.status == TopicStatus.UNUSED.value,
                )
                .delete(synchronize_session=False)
            )

        db.add_all(new_records)
        db.commit()
        for record in new_records:
            db.refresh(record)

        logger.info(
            "Generated %d unique topics for niche '%s' (skipped %d duplicates, replace_unused=%s)",
            len(new_records),
            niche.name,
            skipped,
            request.replace_unused,
        )

        return GenerateTopicsResponse(
            niche_id=niche.id,
            niche_name=niche.name,
            requested_count=request.count,
            created_count=len(new_records),
            skipped_duplicates=skipped,
            topics=[TopicResponse.model_validate(r) for r in new_records],
        )
    except SQLAlchemyError:
        db.rollback()
        logger.exception("Database error while saving generated topics for niche %s", niche_id)
        raise HTTPException(
            status_code=500,
            detail="Topics generated but database saving failed.",
        )


@router.delete("/{niche_id}/topics/{topic_id}")
def delete_topic(
    niche_id: int,
    topic_id: int,
    db: Session = Depends(get_db),
):
    """Delete a single topic belonging to a niche."""
    topic = (
        db.query(Topic)
        .filter(Topic.id == topic_id, Topic.niche_id == niche_id)
        .first()
    )
    if not topic:
        raise HTTPException(
            status_code=404,
            detail=f"Topic #{topic_id} not found in niche #{niche_id}.",
        )

    try:
        db.delete(topic)
        db.commit()
        return {"message": "Topic deleted successfully", "topic_id": topic_id}
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to delete topic.")
