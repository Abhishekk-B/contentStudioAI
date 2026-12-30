from app.database import Base, engine

# Import all SQLAlchemy models so fresh databases create every table
from app.models import (  # noqa: F401
    InstagramAccount,
    GeneratedPost,
    GeneratedImage,
    Niche,
    Topic,
    ReelPrompt,
)


def create_tables():
    Base.metadata.create_all(bind=engine)
    print("Database tables created successfully!")


if __name__ == "__main__":
    create_tables()
