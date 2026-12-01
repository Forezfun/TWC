"""Allow a recording for an instruction topic title."""

import sqlalchemy as sa

from alembic import op

revision = "topic_title_audio"
down_revision = "admin_api_keys"


def upgrade():
    op.add_column(
        "instruction_topics", sa.Column("title_audio_url", sa.String(2048), nullable=True)
    )


def downgrade():
    op.drop_column("instruction_topics", "title_audio_url")
