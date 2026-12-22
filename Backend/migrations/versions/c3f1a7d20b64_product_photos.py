"""product photos

Revision ID: c3f1a7d20b64
Revises: 1bbd1bff83d6
"""
from alembic import op
import sqlalchemy as sa

revision = "c3f1a7d20b64"
down_revision = "1bbd1bff83d6"
branch_labels = None
depends_on = None


def upgrade():
    for table in ("products", "listings"):
        op.add_column(table, sa.Column("image_url", sa.String(500), nullable=True))
        op.add_column(table, sa.Column("image_public_id", sa.String(255), nullable=True))


def downgrade():
    for table in ("listings", "products"):
        op.drop_column(table, "image_public_id")
        op.drop_column(table, "image_url")
