"""expand otp code hash storage

Revision ID: c73a9f124f41
Revises: 4e749672f5a4
Create Date: 2026-05-14 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa


revision = "c73a9f124f41"
down_revision = "4e749672f5a4"
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table("otp_records", schema=None) as batch_op:
        batch_op.alter_column(
            "otp_code",
            existing_type=sa.String(length=6),
            type_=sa.String(length=64),
            existing_nullable=False,
        )


def downgrade():
    with op.batch_alter_table("otp_records", schema=None) as batch_op:
        batch_op.alter_column(
            "otp_code",
            existing_type=sa.String(length=64),
            type_=sa.String(length=6),
            existing_nullable=False,
        )
