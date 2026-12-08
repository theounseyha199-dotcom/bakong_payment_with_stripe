"""Add separately identified Stripe Sandbox orders, payments and audit records."""
from alembic import op
import sqlalchemy as sa

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade():
    for table in ("products", "orders"):
        op.add_column(table, sa.Column("payment_provider", sa.String(8), nullable=False, server_default="BAKONG"))
    op.execute("""
        INSERT INTO products(name,description,price,currency,is_active,created_at,updated_at,payment_provider)
        SELECT 'Stripe Test Payment','Sandbox card payment · no real money',1.00,'USD',true,now(),now(),'STRIPE'
        WHERE NOT EXISTS (SELECT 1 FROM products WHERE payment_provider='STRIPE' AND name='Stripe Test Payment')
    """)
    op.create_table("stripe_customers", sa.Column("owner_digest", sa.String(64), primary_key=True),
                    sa.Column("customer_id", sa.String(255), unique=True, nullable=False))
    op.create_table("stripe_payments",
        sa.Column("id", sa.String(32), primary_key=True),
        sa.Column("order_id", sa.String(32), sa.ForeignKey("orders.id"), unique=True, nullable=False),
        sa.Column("reference", sa.String(25), unique=True, nullable=False),
        sa.Column("customer_id", sa.String(255), sa.ForeignKey("stripe_customers.customer_id")),
        sa.Column("save_card", sa.Boolean, nullable=False),
        sa.Column("flow", sa.String(8), nullable=False), sa.Column("mode", sa.String(8), nullable=False),
        sa.Column("amount_minor", sa.Integer, nullable=False), sa.Column("currency", sa.String(3), nullable=False),
        sa.Column("status", sa.String(20), nullable=False), sa.Column("provider_status", sa.String(40)),
        sa.Column("intent_id", sa.String(255), unique=True), sa.Column("checkout_id", sa.String(255), unique=True),
        sa.Column("charge_id", sa.String(255), unique=True), sa.Column("method_type", sa.String(32)),
        sa.Column("card_brand", sa.String(32)), sa.Column("card_last4", sa.String(4)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("verified_at", sa.DateTime(timezone=True)),
        sa.CheckConstraint("amount_minor = 100 AND currency = 'USD' AND mode = 'sandbox'"),
        sa.CheckConstraint("flow IN ('checkout','elements')"),
    )
    op.create_table("stripe_refunds",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("payment_id", sa.String(32), sa.ForeignKey("stripe_payments.id"), nullable=False),
        sa.Column("provider_id", sa.String(255), unique=True),
        sa.Column("amount_minor", sa.Integer, nullable=False), sa.Column("currency", sa.String(3), nullable=False),
        sa.Column("reason", sa.String(32)), sa.Column("status", sa.String(32), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False), sa.CheckConstraint("amount_minor > 0"),
    )
    op.create_index("ix_stripe_refunds_payment_id", "stripe_refunds", ["payment_id"])
    op.create_table("stripe_webhook_events",
        sa.Column("event_id", sa.String(255), primary_key=True), sa.Column("event_type", sa.String(80), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade():
    # Removing the provider boundary after sandbox use could expose those orders to Bakong.
    raise RuntimeError("Stripe Sandbox migration is forward-only to preserve payment history")
