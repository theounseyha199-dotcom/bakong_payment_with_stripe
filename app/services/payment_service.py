import hashlib
import re
import time
from datetime import timedelta
from threading import Lock
from uuid import uuid4

import httpx
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.config import settings
from app.core.database import now
from app.models import Payment, TransactionRecord
from app.repositories.order_repository import owned_order
from app.repositories.payment_repository import latest_payment, owned_payment
from app.schemas.payment import PaymentResult
from app.services.bakong_client import BakongClient, LookupError
from app.services.khqr_service import KHQRService
from app.services.transaction_validation import aware, validate_transaction

provider_lock = Lock()
provider_available_at = 0.0


def result(payment):
    return PaymentResult(
        order_id=payment.order_id, payment_id=payment.id, amount=payment.expected_amount,
        currency=payment.currency, qr_string=payment.qr_payload, md5=payment.qr_md5,
        qr_image_url=f"/api/v1/payments/{payment.id}/qr", status=payment.status,
        expires_at=aware(payment.expires_at), paid_at=aware(payment.paid_at) if payment.paid_at else None, mode=payment.mode,
        payment_reference=payment.payment_reference, review_reason=payment.review_reason,
        receiver_account=payment.receiver_account, transaction_validated=payment.status == "PAID",
    )


def expire(payment, at):
    if payment.status == "PENDING" and aware(payment.expires_at) <= at:
        payment.status = "EXPIRED"
    return payment


def generate(db, order_id, digest):
    if not settings.ready:
        raise HTTPException(503, "bakong_configuration_required")
    order = owned_order(db, order_id, digest, lock=True)
    if order.payment_provider != "BAKONG":
        raise HTTPException(409, "stripe_sandbox_order_only")
    if order.status != "PENDING":
        raise HTTPException(409, "order_ineligible")
    at = now()
    previous = latest_payment(db, order_id)
    base_url = settings.bakong_api_base_url.rstrip("/") if settings.bakong_mode == "real" else ""
    if previous is not None:
        expire(previous, at)
        if (previous.mode, previous.provider_base_url) != (settings.bakong_mode, base_url):
            raise HTTPException(409, "order_payment_environment_changed")
        if previous.status == "PENDING":
            return previous
        db.flush()
    payment_id = uuid4().hex
    reference = "P" + payment_id[:24]
    expires = at + timedelta(seconds=settings.payment_seconds)
    try:
        payload = KHQRService.generate(
            settings.receiver, settings.bakong_merchant_name or "Classroom Coffee",
            settings.bakong_merchant_city or "Phnom Penh", order.currency, order.total_amount,
            reference, at, expires, settings.bakong_merchant_id, settings.bakong_acquiring_bank,
        )
    except ValueError as error:
        raise HTTPException(503, "invalid_khqr_configuration") from error
    payment = Payment(id=payment_id, order_id=order.id, payment_reference=reference,
                      receiver_account=settings.receiver, expected_amount=order.total_amount,
                      currency=order.currency, mode=settings.bakong_mode, provider_base_url=base_url, qr_payload=payload,
                      qr_md5=KHQRService.md5(payload), expires_at=expires, created_at=at)
    db.add(payment)
    db.commit()
    return payment


def mock_transport(payment):
    def respond(request):
        scenario = settings.mock_scenario
        if scenario == "timeout":
            raise httpx.ReadTimeout("Classroom timeout", request=request)
        if scenario == "unauthorized":
            return httpx.Response(401)
        if scenario == "rate_limit":
            return httpx.Response(429, headers={"Retry-After": "30"})
        if scenario == "pending":
            return httpx.Response(200, json={
                "responseCode": 1, "errorCode": 1,
                "responseMessage": "Mock transaction unavailable", "data": None,
            })
        amount = payment.expected_amount + (1 if scenario == "mismatch" else 0)
        return httpx.Response(200, json={
            "responseCode": 0, "responseMessage": "MOCK PAYMENT",
            "data": {"hash": hashlib.sha256(payment.qr_payload.encode()).hexdigest(),
                     "fromAccountId": "payer@demo", "toAccountId": payment.receiver_account,
                     "currency": payment.currency, "amount": str(amount)},
        })
    return httpx.MockTransport(respond)


def lookup(payment):
    global provider_available_at
    if payment.mode != settings.bakong_mode or not settings.ready:
        raise LookupError("bakong_configuration_required", 503)
    if payment.mode == "mock":
        return BakongClient("https://mock.invalid", "", mock_transport(payment)).lookup(payment.qr_md5)
    if payment.provider_base_url != settings.bakong_api_base_url.rstrip("/"):
        raise LookupError("payment_environment_changed", 503)
    if not provider_lock.acquire(blocking=False):
        raise LookupError("local_rate_limit", 429, settings.verify_interval)
    try:
        if time.monotonic() < provider_available_at:
            raise LookupError("local_rate_limit", 429, max(1, int(provider_available_at - time.monotonic()) + 1))
        provider_available_at = time.monotonic() + settings.verify_interval
        return BakongClient(settings.bakong_api_base_url,
                            settings.bakong_api_token.get_secret_value()).lookup(payment.qr_md5)
    except LookupError as error:
        if error.code == "provider_rate_limit":
            provider_available_at = time.monotonic() + error.retry_after
        raise
    finally:
        provider_lock.release()


def verify(db, payment_id, digest):
    _, payment = owned_payment(db, payment_id, digest, lock=True)
    at = now()
    if payment.status in {"PAID", "REVIEW_REQUIRED"}:
        return payment
    if payment.next_verify_at and aware(payment.next_verify_at) > at:
        raise HTTPException(429, "verification_cooldown",
                            headers={"Retry-After": str(settings.verify_interval)})
    payment.next_verify_at = at + timedelta(seconds=settings.verify_interval)
    db.commit()
    try:
        transaction = lookup(payment)
    except LookupError as error:
        headers = {"Retry-After": str(error.retry_after)} if error.retry_after else None
        raise HTTPException(error.status, error.code, headers=headers) from error

    observed_at = now()
    order, payment = owned_payment(db, payment_id, digest, lock=True)
    if payment.status in {"PAID", "REVIEW_REQUIRED"}:
        return payment
    if transaction is None:
        expire(payment, observed_at)
        db.commit()
        return payment

    reason = validate_transaction(transaction, payment, order, observed_at)
    transaction_hash = transaction.hash.lower() if re.fullmatch(r"[a-fA-F0-9]{64}", transaction.hash) else None
    record = TransactionRecord(
        payment_id=payment.id, transaction_hash=transaction_hash, sender_account=None,
        receiver_account=transaction.toAccountId, amount=transaction.amount,
        currency=transaction.currency, validation_status=reason or "VALID",
    )
    try:
        with db.begin_nested():
            db.add(record)
            db.flush()
    except IntegrityError:
        if transaction_hash is None or db.scalar(
            select(TransactionRecord.id).where(TransactionRecord.transaction_hash == transaction_hash)
        ) is None:
            raise
        reason = "duplicate_transaction"
    if reason:
        if order.status != "PAID":
            order.status = "REVIEW_REQUIRED"
        payment.status = "REVIEW_REQUIRED"
        payment.review_reason = reason
    else:
        payment.provider_transaction_hash = transaction_hash
        payment.status = order.status = "PAID"
        payment.paid_at = observed_at
    db.commit()
    return payment
