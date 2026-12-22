"""profile photos

Revision ID: e7a4c2d91f30
Revises: d58e0b9a4c17
"""
from alembic import op
import sqlalchemy as sa

revision = "e7a4c2d91f30"
down_revision = "d58e0b9a4c17"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("users", sa.Column("image_url", sa.String(500), nullable=True))
    op.add_column("users", sa.Column("image_public_id", sa.String(255), nullable=True))


def downgrade():
    op.drop_column("users", "image_public_id")
    op.drop_column("users", "image_url")
