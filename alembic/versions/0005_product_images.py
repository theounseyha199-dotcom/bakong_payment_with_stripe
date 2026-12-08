"""Add product image storage and update timestamps."""
import sqlalchemy as sa
from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("products", sa.Column("image_key", sa.String(37), nullable=True))
    op.add_column("products", sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True))
    op.execute("UPDATE products SET updated_at = created_at")
    op.alter_column("products", "updated_at", nullable=False)


def downgrade():
    op.drop_column("products", "updated_at")
    op.drop_column("products", "image_key")
