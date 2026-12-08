from datetime import datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, ConfigDict, field_serializer
from app.core.config import Currency

PaymentStatus = Literal["PENDING", "PAID", "EXPIRED", "CANCELED", "REVIEW_REQUIRED"]


class PaymentResult(BaseModel):
    order_id: str
    payment_id: str
    payment_reference: str
    receiver_account: str
    transaction_validated: bool
    amount: Decimal
    currency: Currency
    qr_string: str
    md5: str
    qr_image_url: str
    status: PaymentStatus
    expires_at: datetime
    paid_at: datetime | None
    review_reason: str | None
    mode: Literal["mock", "real"]

    @field_serializer("amount")
    def serialize_amount(self, amount: Decimal) -> str:
        if self.currency == "KHR" and amount == amount.to_integral_value():
            return format(amount, ".0f")
        return format(amount, "f")


class TransactionResult(BaseModel):
    id: int
    mode: Literal["mock", "real"]
    model_config = ConfigDict(from_attributes=True)
    payment_id: str
    order_id: str
    payment_reference: str
    transaction_hash: str | None
    amount: Decimal
    currency: str
    transaction_timestamp: datetime | None
    validation_status: str
    payment_status: PaymentStatus
    created_at: datetime
    payment_created_at: datetime
    paid_at: datetime | None


class TransactionSummary(BaseModel):
    total_orders: int
    successful_payments: int
    pending_payments: int
    review_required: int
    usd_revenue: Decimal
    khr_revenue: Decimal
    mock_usd_volume: Decimal
    mock_khr_volume: Decimal


class PaymentHistoryEntry(BaseModel):
    order_number: str
    product_names: list[str]
    paid_at: datetime | None
    payment_reference: str
    amount: Decimal
    currency: Currency
    status: PaymentStatus
    mode: Literal["mock", "real"]


class ReceiptItem(BaseModel):
    name: str
    quantity: int


class PaymentReceipt(PaymentHistoryEntry):
    receiver_name: str | None
    items: list[ReceiptItem]
