"""
Idempotent SQL migration to create the `reel_prompts` table safely
without dropping or altering any existing tables or rows.

Usage:
    python -m app.migrations.add_reel_prompts
"""

from sqlalchemy import text

from app.database import engine

MIGRATION_STATEMENTS = [
    """
    CREATE TABLE IF NOT EXISTS reel_prompts (
        id SERIAL PRIMARY KEY,
        original_post_id INTEGER NULL REFERENCES generated_posts(id) ON DELETE SET NULL,
        topic VARCHAR(255) NOT NULL,
        prompt TEXT NOT NULL,
        duration INTEGER NOT NULL DEFAULT 30,
        visual_style VARCHAR(50) NOT NULL DEFAULT 'Tech/Developer',
        language VARCHAR(50) NOT NULL DEFAULT 'English',
        aspect_ratio VARCHAR(20) NOT NULL DEFAULT '9:16',
        provider_used VARCHAR(30) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
    """,
    "CREATE INDEX IF NOT EXISTS ix_reel_prompts_original_post_id ON reel_prompts (original_post_id)",
    "CREATE INDEX IF NOT EXISTS ix_reel_prompts_topic ON reel_prompts (topic)",
    "CREATE INDEX IF NOT EXISTS ix_reel_prompts_created_at ON reel_prompts (created_at DESC)",
]


def run_migration() -> None:
    with engine.begin() as conn:
        for statement in MIGRATION_STATEMENTS:
            conn.execute(text(statement))
    print("Migration complete: reel_prompts table is ready.")


if __name__ == "__main__":
    run_migration()
