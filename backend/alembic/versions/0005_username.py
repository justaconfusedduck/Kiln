"""Add username column to users table

Revision ID: 0005_username
Revises: 0004_images
Create Date: 2026-12-25 02:42:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0005_username"
down_revision: Union[str, None] = "0004_images"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("username", sa.String(80), nullable=False, server_default=""),
    )
    op.execute(
        "UPDATE users SET username = split_part(email, '@', 1) WHERE username = '';"
    )


def downgrade() -> None:
    op.drop_column("users", "username")

