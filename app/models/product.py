from datetime import datetime
from decimal import Decimal
from sqlalchemy import DateTime, Numeric, String, CheckConstraint
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base, now


class Product(Base):
    __tablename__ = "products"
    __table_args__ = (CheckConstraint("price > 0"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    description: Mapped[str] = mapped_column(String(255))
    price: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    payment_provider: Mapped[str] = mapped_column(String(8), default="BAKONG", server_default="BAKONG")
    currency: Mapped[str] = mapped_column(String(3), index=True)
    is_active: Mapped[bool] = mapped_column(default=True)
    image_key: Mapped[str | None] = mapped_column(String(37))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
