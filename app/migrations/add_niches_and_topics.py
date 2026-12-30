"""
Idempotent SQL migration to create `niches` and `topics` tables safely
without dropping or altering any existing tables or rows.

Usage:
    python -m app.migrations.add_niches_and_topics
"""

from sqlalchemy import text

from app.database import engine

MIGRATION_STATEMENTS = [
    """
    CREATE TABLE IF NOT EXISTS niches (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL UNIQUE,
        description TEXT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
    """,
    "CREATE INDEX IF NOT EXISTS ix_niches_name ON niches (name)",
    """
    CREATE TABLE IF NOT EXISTS topics (
        id SERIAL PRIMARY KEY,
        niche_id INTEGER NOT NULL REFERENCES niches(id) ON DELETE CASCADE,
        title VARCHAR(255) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'unused',
        generated_post_id INTEGER NULL REFERENCES generated_posts(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        used_at TIMESTAMPTZ NULL,
        CONSTRAINT uq_topic_niche_title UNIQUE (niche_id, title)
    )
    """,
    "CREATE INDEX IF NOT EXISTS ix_topics_niche_id ON topics (niche_id)",
    "CREATE INDEX IF NOT EXISTS ix_topics_status ON topics (status)",
    "CREATE INDEX IF NOT EXISTS ix_topics_generated_post_id ON topics (generated_post_id)",
]


def run_migration() -> None:
    with engine.begin() as conn:
        for statement in MIGRATION_STATEMENTS:
            conn.execute(text(statement))
    print("Migration complete: niches and topics tables are ready.")


if __name__ == "__main__":
    run_migration()
