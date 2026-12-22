"""private files in the database

Revision ID: d58e0b9a4c17
Revises: c3f1a7d20b64
"""
from alembic import op
import sqlalchemy as sa

revision = "d58e0b9a4c17"
down_revision = "c3f1a7d20b64"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "stored_files",
        sa.Column("key", sa.String(255), nullable=False),
        sa.Column("content", sa.LargeBinary(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("key", name=op.f("pk_stored_files")),
    )


def downgrade():
    op.drop_table("stored_files")
