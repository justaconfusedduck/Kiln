"""Add image_url to restaurants and dishes

Revision ID: 0004_images
Revises: 0003_floor_plan_and_reviews
Create Date: 2026-12-25 01:08:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0004_images"
down_revision: Union[str, None] = "0003_floor_plan_and_reviews"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "restaurants",
        sa.Column("image_url", sa.Text(), nullable=False, server_default=""),
    )
    op.add_column(
        "dishes",
        sa.Column("image_url", sa.Text(), nullable=False, server_default=""),
    )


def downgrade() -> None:
    op.drop_column("dishes", "image_url")
    op.drop_column("restaurants", "image_url")

