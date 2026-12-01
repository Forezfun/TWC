"""Add keys for the draft instructions API."""

import sqlalchemy as sa

from alembic import op

revision = "draft_api_keys"
down_revision = "6ee84a370c15"


def upgrade():
    op.create_table(
        "draft_api_keys",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("digest", sa.String(64), nullable=False, unique=True),
        sa.Column("hint", sa.String(8), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
    )


def downgrade():
    op.drop_table("draft_api_keys")
