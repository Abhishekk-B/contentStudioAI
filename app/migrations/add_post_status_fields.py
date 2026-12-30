"""
Idempotent migration script to add lifecycle status and scheduling columns
to the existing `generated_posts` table without losing data.

Usage:
    python -m app.migrations.add_post_status_fields
"""

from sqlalchemy import text

from app.database import engine

MIGRATION_STATEMENTS = [
    "ALTER TABLE generated_posts ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'draft'",
    "ALTER TABLE generated_posts ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMPTZ NULL",
    "ALTER TABLE generated_posts ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ NULL",
    "ALTER TABLE generated_posts ADD COLUMN IF NOT EXISTS publish_error TEXT NULL",
    "ALTER TABLE generated_posts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
    "CREATE INDEX IF NOT EXISTS ix_generated_posts_status ON generated_posts (status)",
    "CREATE INDEX IF NOT EXISTS ix_generated_posts_scheduled_at ON generated_posts (scheduled_at)",
]


def run_migration() -> None:
    with engine.begin() as conn:
        for statement in MIGRATION_STATEMENTS:
            conn.execute(text(statement))
    print("Migration complete: status and scheduling columns are ready.")


if __name__ == "__main__":
    run_migration()
