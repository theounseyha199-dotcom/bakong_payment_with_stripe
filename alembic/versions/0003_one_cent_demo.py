"""Set the KHQR demonstration item to USD 0.01."""
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("""
        UPDATE products
        SET price = 0.01, description = 'USD 0.01 payment demonstration'
        WHERE name = 'KHQR Test Payment' AND currency = 'USD'
          AND description = 'USD 0.10 payment demonstration' AND price = 0.10
    """)


def downgrade():
    op.execute("""
        UPDATE products
        SET price = 0.10, description = 'USD 0.10 payment demonstration'
        WHERE name = 'KHQR Test Payment' AND currency = 'USD'
          AND description = 'USD 0.01 payment demonstration' AND price = 0.01
    """)
