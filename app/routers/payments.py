from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from decimal import Decimal
from sqlalchemy import func, select
from app.core.auth import admin, owner
from app.core.config import settings
from app.core.database import database, now
from app.models import Order, Payment, Product, TransactionRecord
from app.repositories.payment_repository import owned_payment
from app.schemas.payment import PaymentHistoryEntry, PaymentReceipt, PaymentResult, ReceiptItem, TransactionResult, TransactionSummary
from app.services.khqr_service import KHQRService
from app.services.payment_service import expire, result, verify
from app.services.transaction_validation import aware

router = APIRouter(tags=["Payments"])


def customer_attempts(digest):
    return select(Payment, Order).join(Order, Order.id == Payment.order_id).where(
        Order.owner_digest == digest
    )


def product_names(db, orders):
    ids = {item.product_id for order in orders for item in order.items}
    return dict(db.execute(select(Product.id, Product.name).where(Product.id.in_(ids))).all())


def customer_entry(payment, order, names, observed_at):
    return PaymentHistoryEntry(
        order_number=order.order_number,
        product_names=[names[item.product_id] for item in order.items if item.product_id in names],
        payment_reference=payment.payment_reference,
        amount=payment.expected_amount,
        currency=payment.currency,
        status=expire(payment, observed_at).status,
        mode=payment.mode,
        paid_at=aware(payment.paid_at) if payment.paid_at else None,
    )


def stored_receiver_name(payload: str) -> str | None:
    # Read the original top-level merchant name (59) from the saved ASCII KHQR.
    offset = 0
    while offset + 4 <= len(payload):
        tag, length = payload[offset:offset + 2], payload[offset + 2:offset + 4]
        if not length.isascii() or not length.isdigit():
            return None
        start = offset + 4
        offset = start + int(length)
        if offset > len(payload):
            return None
        if tag == "59":
            return payload[start:offset].strip() or None
    return None


@router.get("/payments", response_model=list[PaymentHistoryEntry])
def payment_history(digest=Depends(owner), db=Depends(database)):
    attempts = db.execute(
        customer_attempts(digest).order_by(Payment.created_at.desc(), Payment.id.desc()).limit(100)
    ).all()
    names = product_names(db, [order for _, order in attempts])
    observed_at = now()
    return [customer_entry(payment, order, names, observed_at) for payment, order in attempts]


@router.get("/payments/receipts/{reference}", response_model=PaymentReceipt)
def payment_receipt(reference: str, digest=Depends(owner), db=Depends(database)):
    row = db.execute(customer_attempts(digest).where(Payment.payment_reference == reference)).one_or_none()
    if row is None:
        raise HTTPException(404, "receipt_not_found")
    payment, order = row
    names = product_names(db, [order])
    entry = customer_entry(payment, order, names, now())
    return PaymentReceipt(
        **entry.model_dump(), receiver_name=stored_receiver_name(payment.qr_payload),
        items=[ReceiptItem(name=names[item.product_id], quantity=item.quantity)
               for item in order.items if item.product_id in names],
    )


@router.get("/payments/{id}", response_model=PaymentResult)
def status(id: str, digest=Depends(owner), db=Depends(database)):
    _, payment = owned_payment(db, id, digest)
    return result(expire(payment, now()))


@router.get("/payments/{id}/qr", response_class=Response,
            responses={200: {"content": {"image/png": {}}}})
def qr(id: str, digest=Depends(owner), db=Depends(database)):
    _, payment = owned_payment(db, id, digest)
    current_base = settings.bakong_api_base_url.rstrip("/") if settings.bakong_mode == "real" else ""
    if not settings.ready or (payment.mode, payment.provider_base_url) != (settings.bakong_mode, current_base):
        raise HTTPException(409, "payment_environment_changed")
    if expire(payment, now()).status != "PENDING":
        raise HTTPException(409, "qr_inactive")
    return Response(KHQRService.png(payment.qr_payload), media_type="image/png")


@router.post("/payments/{id}/verify", response_model=PaymentResult,
             responses={429: {"description": "Verification cooldown or provider quota"},
                        502: {"description": "Provider authentication or response error"},
                        503: {"description": "Provider connection or configuration error"},
                        504: {"description": "Provider timeout"}})
def verification(id: str, digest=Depends(owner), db=Depends(database)):
    return result(verify(db, id, digest))


@router.get("/transactions", response_model=list[TransactionResult], dependencies=[Depends(admin)])
def transactions(limit: Annotated[int, Query(ge=1, le=100)] = 30,
                 before: Annotated[int | None, Query(gt=0)] = None, db=Depends(database)):
    query = (
        select(*TransactionRecord.__table__.columns, Payment.mode, Payment.payment_reference,
               Payment.order_id, Payment.created_at.label("payment_created_at"), Payment.paid_at,
               Payment.status.label("payment_status"))
        .join(Payment, Payment.id == TransactionRecord.payment_id)
        .order_by(TransactionRecord.id.desc())
        .limit(limit)
    )
    if before is not None:
        query = query.where(TransactionRecord.id < before)
    return list(db.execute(query).mappings())


@router.get("/transactions/summary", response_model=TransactionSummary, dependencies=[Depends(admin)])
def transaction_summary(db=Depends(database)):
    groups = list(db.execute(
        select(Payment.status, Payment.currency, Payment.mode, func.count(), func.sum(Payment.expected_amount))
        .group_by(Payment.status, Payment.currency, Payment.mode)
        .where(Payment.status != "PENDING")
    ))
    pending = db.scalar(select(func.count()).select_from(Payment).where(
        Payment.status == "PENDING", Payment.expires_at > now()
    ))
    revenue = {"USD": Decimal(0), "KHR": Decimal(0)}
    mock_volume = {"USD": Decimal(0), "KHR": Decimal(0)}
    successful = review_required = 0
    for status, currency, mode, count, amount in groups:
        if status == "PAID":
            successful += count
            if mode == "real" and currency in revenue:
                revenue[currency] += amount
            elif mode == "mock" and currency in mock_volume:
                mock_volume[currency] += amount
        elif status == "REVIEW_REQUIRED":
            review_required += count
    return TransactionSummary(
        total_orders=db.scalar(select(func.count()).select_from(Order).where(Order.payment_provider == "BAKONG")),
        successful_payments=successful, pending_payments=pending, review_required=review_required,
        usd_revenue=revenue["USD"], khr_revenue=revenue["KHR"],
        mock_usd_volume=mock_volume["USD"], mock_khr_volume=mock_volume["KHR"],
    )
