"""add_message_image_id

Revision ID: f2a9c4b1e8d0
Revises: d1e5df59bc40
Create Date: 2026-12-16 08:30:00.000000
"""

from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = 'f2a9c4b1e8d0'
down_revision: Union[str, None] = 'd1e5df59bc40'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('messages', sa.Column('image_id', sa.String(length=36), nullable=True))
    op.create_index(op.f('ix_messages_image_id'), 'messages', ['image_id'], unique=False)
    op.create_foreign_key(
        'fk_messages_image_id_generated_images',
        'messages',
        'generated_images',
        ['image_id'],
        ['id'],
        ondelete='SET NULL',
    )


def downgrade() -> None:
    op.drop_constraint('fk_messages_image_id_generated_images', 'messages', type_='foreignkey')
    op.drop_index(op.f('ix_messages_image_id'), table_name='messages')
    op.drop_column('messages', 'image_id')
