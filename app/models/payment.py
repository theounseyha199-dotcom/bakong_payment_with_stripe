from datetime import datetime
from decimal import Decimal
from sqlalchemy import DateTime, ForeignKey, Numeric, String, Text, Index, text
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base, now


class Payment(Base):
    __tablename__ = "payments"
    __table_args__ = (
        Index("uq_order_paid", "order_id", unique=True, postgresql_where=text("status = 'PAID'"), sqlite_where=text("status = 'PAID'")),
        Index("uq_order_pending", "order_id", unique=True, postgresql_where=text("status = 'PENDING'"), sqlite_where=text("status = 'PENDING'")),
    )
    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    order_id: Mapped[str] = mapped_column(ForeignKey("orders.id"), index=True)
    payment_reference: Mapped[str] = mapped_column(String(25), unique=True)
    receiver_account: Mapped[str] = mapped_column(String(32))
    expected_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    currency: Mapped[str] = mapped_column(String(3))
    mode: Mapped[str] = mapped_column(String(4))
    provider_base_url: Mapped[str] = mapped_column(String(100))
    qr_payload: Mapped[str] = mapped_column(Text)
    qr_md5: Mapped[str] = mapped_column(String(32), unique=True)
    provider_transaction_hash: Mapped[str | None] = mapped_column(String(64), unique=True)
    status: Mapped[str] = mapped_column(String(20), default="PENDING")
    review_reason: Mapped[str | None] = mapped_column(String(40))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    next_verify_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)


class TransactionRecord(Base):
    __tablename__ = "transaction_records"
    id: Mapped[int] = mapped_column(primary_key=True)
    payment_id: Mapped[str] = mapped_column(ForeignKey("payments.id"), index=True)
    transaction_hash: Mapped[str | None] = mapped_column(String(64), unique=True)
    sender_account: Mapped[str | None] = mapped_column(String(64))
    receiver_account: Mapped[str] = mapped_column(String(255))
    amount: Mapped[Decimal] = mapped_column(Numeric)
    currency: Mapped[str] = mapped_column(String(20))
    transaction_timestamp: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    validation_status: Mapped[str] = mapped_column(String(40))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
