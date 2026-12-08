"""Add a fixed-price catalog item for the USD 0.10 demonstration."""
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("""
        UPDATE products SET is_active = true
        WHERE name = 'KHQR Test Payment' AND description = 'USD 0.10 payment demonstration'
          AND currency = 'USD' AND price = 0.10
    """)
    op.execute("""
        INSERT INTO products(name, description, price, currency, is_active, created_at)
        SELECT 'KHQR Test Payment', 'USD 0.10 payment demonstration', 0.10, 'USD', true, now()
        WHERE NOT EXISTS (
            SELECT 1 FROM products
            WHERE name = 'KHQR Test Payment' AND description = 'USD 0.10 payment demonstration'
              AND currency = 'USD' AND price = 0.10
        )
    """)


def downgrade():
    op.execute("""
        UPDATE products SET is_active = false
        WHERE name = 'KHQR Test Payment' AND description = 'USD 0.10 payment demonstration'
          AND currency = 'USD' AND price = 0.10
    """)
