"""Add the independent KHR 100 demonstration price."""
from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("""
        INSERT INTO products(name, description, price, currency, is_active, created_at)
        SELECT 'KHQR Test Payment', 'KHR 100 payment demonstration', 100, 'KHR', true, now()
        WHERE NOT EXISTS (
            SELECT 1 FROM products WHERE name = 'KHQR Test Payment' AND currency = 'KHR'
        )
    """)
    op.execute("""
        UPDATE products SET price = 100, description = 'KHR 100 payment demonstration', is_active = true
        WHERE name = 'KHQR Test Payment' AND currency = 'KHR'
    """)


def downgrade():
    op.execute("""
        UPDATE products SET is_active = false
        WHERE name = 'KHQR Test Payment' AND currency = 'KHR'
          AND price = 100 AND description = 'KHR 100 payment demonstration'
    """)
