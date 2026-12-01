"""Allow a custom pictogram for an instruction topic."""

import sqlalchemy as sa

from alembic import op

revision = "topic_icon"
down_revision = "topic_title_audio"


def upgrade():
    op.add_column("instruction_topics", sa.Column("icon_url", sa.String(2048), nullable=True))


def downgrade():
    op.drop_column("instruction_topics", "icon_url")
