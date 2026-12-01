"""Link full access API keys to their issuing administrator."""

import sqlalchemy as sa

from alembic import op

revision = "admin_api_keys"
down_revision = "draft_api_keys"


def upgrade():
    op.add_column(
        "draft_api_keys",
        sa.Column("owner_id", sa.Integer(), nullable=True),
    )
    op.create_foreign_key(
        "fk_draft_api_keys_owner",
        "draft_api_keys",
        "admin_users",
        ["owner_id"],
        ["id"],
        ondelete="CASCADE",
    )


def downgrade():
    op.drop_constraint("fk_draft_api_keys_owner", "draft_api_keys", type_="foreignkey")
    op.drop_column("draft_api_keys", "owner_id")
