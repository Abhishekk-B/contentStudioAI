
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db

from app.routers.content import router as content_router
from app.routers.images import router as images_router
from app.routers.render import router as render_router
from app.routers.export import router as export_router
from app.routers.niches import router as niches_router
from app.routers.reel_prompts import router as reel_prompts_router
from app.services.image_storage import get_media_root
import logging

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    force=True
)

app = FastAPI(
    title=settings.APP_NAME,
    description="AI-powered Instagram automation backend",
    version="1.0.0"
)

# Configure CORS for local frontend development
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)


# Register routers
app.include_router(content_router)
app.include_router(images_router)
app.include_router(render_router)
app.include_router(export_router)
app.include_router(niches_router)
app.include_router(reel_prompts_router)

# Serve saved media assets (generated images, rendered slides)
app.mount("/media", StaticFiles(directory=str(get_media_root())), name="media")


@app.get("/")
def home():

    return {
        "message": "Instagram AI Automation API is running!",
        "status": "success"
    }


@app.get("/health")
def health_check():

    return {
        "status": "healthy"
    }


@app.get("/db-health")
def database_health(db: Session = Depends(get_db)):

    try:

        db.execute(text("SELECT 1"))

        return {
            "database": "connected",
            "status": "success"
        }

    except Exception:

        raise HTTPException(
            status_code=503,
            detail="Database connection failed"
        )
