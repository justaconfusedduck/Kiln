"""Add multi-restaurant support

Revision ID: 0002_multi_restaurant
Revises: 0001_initial
Create Date: 2026-12-24 13:52:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0002_multi_restaurant"
down_revision: Union[str, None] = "0001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "restaurants",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("slug", sa.String(80), nullable=False, unique=True),
        sa.Column("name", sa.String(160), nullable=False, unique=True),
        sa.Column("cuisine", sa.String(120), nullable=False, server_default=""),
        sa.Column("area", sa.String(120), nullable=False, server_default=""),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default="true"),
    )

    # Seed a default restaurant row if existing data is present during upgrade
    op.execute(
        """
        INSERT INTO restaurants (slug, name, cuisine, area, description)
        VALUES ('default-canteen', 'Default Canteen', 'Indian', 'Central', 'Migrated default restaurant')
        ON CONFLICT DO NOTHING;
        """
    )

    op.add_column(
        "users",
        sa.Column(
            "restaurant_id",
            sa.Integer(),
            sa.ForeignKey("restaurants.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )

    # dishes.restaurant_id
    op.add_column("dishes", sa.Column("restaurant_id", sa.Integer(), nullable=True))
    op.execute("UPDATE dishes SET restaurant_id = (SELECT id FROM restaurants LIMIT 1) WHERE restaurant_id IS NULL;")
    op.alter_column("dishes", "restaurant_id", nullable=False)
    op.create_foreign_key(
        "fk_dishes_restaurant_id", "dishes", "restaurants", ["restaurant_id"], ["id"], ondelete="CASCADE"
    )
    op.drop_constraint("dishes_name_key", "dishes", type_="unique")
    op.create_unique_constraint("uq_dishes_restaurant_name", "dishes", ["restaurant_id", "name"])

    # dining_tables.restaurant_id
    op.add_column("dining_tables", sa.Column("restaurant_id", sa.Integer(), nullable=True))
    op.execute("UPDATE dining_tables SET restaurant_id = (SELECT id FROM restaurants LIMIT 1) WHERE restaurant_id IS NULL;")
    op.alter_column("dining_tables", "restaurant_id", nullable=False)
    op.create_foreign_key(
        "fk_dining_tables_restaurant_id", "dining_tables", "restaurants", ["restaurant_id"], ["id"], ondelete="CASCADE"
    )
    op.drop_constraint("dining_tables_label_key", "dining_tables", type_="unique")
    op.create_unique_constraint("uq_dining_tables_restaurant_label", "dining_tables", ["restaurant_id", "label"])

    # orders.restaurant_id
    op.add_column("orders", sa.Column("restaurant_id", sa.Integer(), nullable=True))
    op.execute("UPDATE orders SET restaurant_id = (SELECT id FROM restaurants LIMIT 1) WHERE restaurant_id IS NULL;")
    op.alter_column("orders", "restaurant_id", nullable=False)
    op.create_foreign_key(
        "fk_orders_restaurant_id", "orders", "restaurants", ["restaurant_id"], ["id"]
    )


def downgrade() -> None:
    op.drop_constraint("fk_orders_restaurant_id", "orders", type_="foreignkey")
    op.drop_column("orders", "restaurant_id")

    op.drop_constraint("uq_dining_tables_restaurant_label", "dining_tables", type_="unique")
    op.drop_constraint("fk_dining_tables_restaurant_id", "dining_tables", type_="foreignkey")
    op.drop_column("dining_tables", "restaurant_id")
    op.create_unique_constraint("dining_tables_label_key", "dining_tables", ["label"])

    op.drop_constraint("uq_dishes_restaurant_name", "dishes", type_="unique")
    op.drop_constraint("fk_dishes_restaurant_id", "dishes", type_="foreignkey")
    op.drop_column("dishes", "restaurant_id")
    op.create_unique_constraint("dishes_name_key", "dishes", ["name"])

    op.drop_column("users", "restaurant_id")
    op.drop_table("restaurants")

