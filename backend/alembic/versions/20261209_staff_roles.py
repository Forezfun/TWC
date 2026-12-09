"""Add staff access roles."""

import sqlalchemy as sa

from alembic import op

revision = "staff_roles"
down_revision = "instruction_card_colors"


def upgrade():
    op.add_column(
        "admin_users", sa.Column("role", sa.String(16), nullable=False, server_default="admin")
    )
    op.add_column(
        "draft_api_keys", sa.Column("scope", sa.String(16), nullable=False, server_default="draft")
    )
    op.execute("UPDATE draft_api_keys SET scope = 'admin' WHERE owner_id IS NOT NULL")


def downgrade():
    op.drop_column("draft_api_keys", "scope")
    op.drop_column("admin_users", "role")
