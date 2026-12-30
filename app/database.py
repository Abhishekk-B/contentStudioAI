
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import settings


# 1. Create database engine
engine = create_engine(
    settings.DATABASE_URL,
    echo=settings.DEBUG,
    pool_pre_ping=True
)


# 2. Create session factory
SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False
)


# 3. Create declarative base
class Base(DeclarativeBase):
    pass


# 4. Database dependency
def get_db():

    db = SessionLocal()

    try:
        yield db

    finally:
        db.close()
