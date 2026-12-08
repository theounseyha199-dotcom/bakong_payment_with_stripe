from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, now


class StripeCustomer(Base):
    __tablename__ = "stripe_customers"
    owner_digest: Mapped[str] = mapped_column(String(64), primary_key=True)
    customer_id: Mapped[str] = mapped_column(String(255), unique=True)


class StripePayment(Base):
    __tablename__ = "stripe_payments"
    __table_args__ = (
        CheckConstraint("amount_minor = 100 AND currency = 'USD' AND mode = 'sandbox'"),
        CheckConstraint("flow IN ('checkout','elements')"),
    )
    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    order_id: Mapped[str] = mapped_column(ForeignKey("orders.id"), unique=True)
    reference: Mapped[str] = mapped_column(String(25), unique=True)
    customer_id: Mapped[str | None] = mapped_column(ForeignKey("stripe_customers.customer_id"))
    save_card: Mapped[bool] = mapped_column(default=False)
    flow: Mapped[str] = mapped_column(String(8))
    mode: Mapped[str] = mapped_column(String(8), default="sandbox")
    amount_minor: Mapped[int]
    currency: Mapped[str] = mapped_column(String(3), default="USD")
    status: Mapped[str] = mapped_column(String(20), default="PENDING")
    provider_status: Mapped[str | None] = mapped_column(String(40))
    intent_id: Mapped[str | None] = mapped_column(String(255), unique=True)
    checkout_id: Mapped[str | None] = mapped_column(String(255), unique=True)
    charge_id: Mapped[str | None] = mapped_column(String(255), unique=True)
    method_type: Mapped[str | None] = mapped_column(String(32))
    card_brand: Mapped[str | None] = mapped_column(String(32))
    card_last4: Mapped[str | None] = mapped_column(String(4))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class StripeRefund(Base):
    __tablename__ = "stripe_refunds"
    __table_args__ = (CheckConstraint("amount_minor > 0"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    payment_id: Mapped[str] = mapped_column(ForeignKey("stripe_payments.id"), index=True)
    provider_id: Mapped[str | None] = mapped_column(String(255), unique=True)
    amount_minor: Mapped[int]
    currency: Mapped[str] = mapped_column(String(3), default="USD")
    reason: Mapped[str | None] = mapped_column(String(32))
    status: Mapped[str] = mapped_column(String(32), default="submitting")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class StripeWebhookEvent(Base):
    __tablename__ = "stripe_webhook_events"
    event_id: Mapped[str] = mapped_column(String(255), primary_key=True)
    event_type: Mapped[str] = mapped_column(String(80))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
