"""Add optional background colors to topic and scenario cards."""

import sqlalchemy as sa

from alembic import op

revision = "instruction_card_colors"
down_revision = "topic_icon"


def upgrade():
    for table in ("instruction_topics", "instructions"):
        op.add_column(table, sa.Column("background_color", sa.String(7), nullable=True))


def downgrade():
    for table in ("instructions", "instruction_topics"):
        op.drop_column(table, "background_color")
