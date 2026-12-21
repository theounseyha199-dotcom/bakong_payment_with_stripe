from datetime import datetime
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, StrictBool
from sqlalchemy import func, select
from starlette.concurrency import run_in_threadpool

from app.core.auth import admin, owner
from app.core.config import settings
from app.core.database import database
from app.models import Order, StripePayment, StripeRefund
from app.services.stripe_client import (
    connection_check, provider_call, sandbox_object, stripe_api, stripe_configuration,
)
from app.services.stripe_payments import (
    locked_payment, owned_stripe_order, reconcile_payment, start_payment, stripe_customer, stripe_result,
)
from app.services.stripe_refunds import confirmed_charge, issue_refund, refund_result, refunds_for
from app.services.stripe_webhook import parse_event, process_event

router = APIRouter(tags=["Stripe Sandbox"])
webhooks = APIRouter(tags=["Stripe webhooks"])


class StartRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    flow: Literal["elements", "checkout"]
    save_card: StrictBool = False


class RefundRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    request_id: UUID
    amount_minor: int | None = Field(default=None, gt=0, strict=True)
    currency: Literal["USD"] = "USD"
    reason: Literal["duplicate", "fraudulent", "requested_by_customer"] | None = None


class CustomerUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=80)


class StripePaymentResult(BaseModel):
    id: str
    order_id: str
    reference: str
    provider: Literal["STRIPE"]
    mode: Literal["sandbox"]
    flow: Literal["checkout", "elements"]
    save_card: bool
    currency: Literal["USD"]
    amount: str
    status: Literal["PENDING", "PAID", "EXPIRED", "CANCELED", "REVIEW_REQUIRED"]
    provider_status: str | None
    transaction_validated: bool
    client_secret: str | None
    checkout_url: str | None
    verified_at: datetime | None
    refunded_minor: int = 0


class StripeHistoryResult(StripePaymentResult):
    order_number: str
    product_names: list[str]


def refund_totals():
    return (
        select(StripeRefund.payment_id, func.sum(StripeRefund.amount_minor).label("total"))
        .where(StripeRefund.status == "succeeded")
        .group_by(StripeRefund.payment_id).subquery()
    )


def payment_view(db, payment):
    confirmed = db.scalar(select(func.coalesce(func.sum(StripeRefund.amount_minor), 0))
                          .where(StripeRefund.payment_id == payment.id, StripeRefund.status == "succeeded"))
    return {**stripe_result(payment), "refunded_minor": confirmed}


def payment_examples():
    pending = {
        "id": "12345678901234567890123456789012", "order_id": "demo-order", "reference": "Sdemo",
        "provider": "STRIPE", "mode": "sandbox", "flow": "elements", "save_card": False,
        "currency": "USD", "amount": "1.00", "status": "PENDING", "provider_status": "processing",
        "transaction_validated": False, "client_secret": None, "checkout_url": None, "verified_at": None,
        "refunded_minor": 0,
    }
    paid = {**pending, "status": "PAID", "provider_status": "succeeded", "transaction_validated": True,
            "verified_at": "2026-12-08T04:00:00Z"}
    return {200: {"content": {"application/json": {"examples": {
        "processing": {"value": pending},
        "declined_retryable": {"value": {**pending, "provider_status": "requires_payment_method"}},
        "expired": {"value": {**pending, "flow": "checkout", "status": "EXPIRED", "provider_status": "expired"}},
        "successful": {"value": paid},
        "partially_refunded": {"value": {**paid, "refunded_minor": 25}},
        "fully_refunded": {"value": {**paid, "refunded_minor": 100}},
    }}}}}


@router.get("/stripe/config")
def public_config():
    key = settings.stripe_publishable_key.get_secret_value()
    return {"publishable_key": key if settings.stripe_mode == "sandbox" and key.startswith("pk_test_") else None}


@webhooks.get("/health/stripe")
def stripe_health(probe: bool = False):
    missing, invalid = stripe_configuration()
    result = {"mode": "sandbox", "missing": missing, "invalid": invalid,
              "connection_verified": False, "configured": not invalid and "STRIPE_SECRET_KEY" not in missing}
    if probe and result["configured"]:
        try:
            result.update(connection_check())
        except HTTPException as error:
            result["connection_error"] = error.detail
    return result


@router.post("/orders/{order_id}/payments/stripe", response_model=StripePaymentResult)
def create_payment(order_id: str, body: StartRequest, digest=Depends(owner), db=Depends(database)):
    if body.flow == "checkout" and body.save_card:
        raise HTTPException(422, "stripe_save_card_elements_only")
    if body.flow == "elements":
        missing, invalid = stripe_configuration()
        if "STRIPE_PUBLISHABLE_KEY" in missing or invalid:
            raise HTTPException(503, "stripe_test_publishable_key_required")
    owned_stripe_order(db, order_id, digest)
    return start_payment(db, stripe_api(), order_id, digest, body.flow, body.save_card)


def order_attempt(db, order_id, digest, lock=False):
    order = owned_stripe_order(db, order_id, digest)
    payment_id = db.scalar(select(StripePayment.id).where(StripePayment.order_id == order_id))
    if not payment_id:
        raise HTTPException(404, "stripe_attempt_not_found")
    return order, locked_payment(db, payment_id) if lock else db.get(StripePayment, payment_id)


@router.get("/orders/{order_id}/payments/stripe", response_model=StripePaymentResult, responses=payment_examples())
def status(order_id: str, digest=Depends(owner), db=Depends(database)):
    _, payment = order_attempt(db, order_id, digest)
    return payment_view(db, payment)


@router.post("/orders/{order_id}/payments/stripe/verify", response_model=StripePaymentResult)
def verify(order_id: str, digest=Depends(owner), db=Depends(database)):
    order, payment = order_attempt(db, order_id, digest, lock=True)
    reconcile_payment(db, stripe_api(), payment, order)
    db.commit()
    return payment_view(db, payment)


@router.post("/orders/{order_id}/payments/stripe/cancel", response_model=StripePaymentResult)
def cancel(order_id: str, digest=Depends(owner), db=Depends(database)):
    order, payment = order_attempt(db, order_id, digest, lock=True)
    if payment.flow != "elements" or not payment.intent_id or payment.status != "PENDING":
        raise HTTPException(409, "stripe_attempt_not_cancelable")
    api = stripe_api()
    provider_call(api.payment_intents.cancel, payment.intent_id, {})
    reconcile_payment(db, api, payment, order)
    db.commit()
    return payment_view(db, payment)


@router.post("/stripe/customer")
def create_customer(digest=Depends(owner), db=Depends(database)):
    customer = stripe_customer(db, stripe_api(), digest, create=True)
    db.commit()
    return {"customer_id": customer.customer_id, "mode": "sandbox"}


@router.get("/stripe/customer")
def get_customer(digest=Depends(owner), db=Depends(database)):
    api = stripe_api()
    local = stripe_customer(db, api, digest)
    if not local:
        raise HTTPException(404, "stripe_customer_not_found")
    remote = provider_call(api.customers.retrieve, local.customer_id)
    if sandbox_object(remote, "cus_") != local.customer_id or remote.get("deleted"):
        raise HTTPException(502, "stripe_customer_mismatch")
    return {"customer_id": local.customer_id, "name": remote.get("name"), "mode": "sandbox"}


@router.patch("/stripe/customer")
def update_customer(body: CustomerUpdate, digest=Depends(owner), db=Depends(database)):
    api = stripe_api()
    local = stripe_customer(db, api, digest)
    if not local:
        raise HTTPException(404, "stripe_customer_not_found")
    remote = provider_call(api.customers.update, local.customer_id, {"name": body.name})
    if sandbox_object(remote, "cus_") != local.customer_id:
        raise HTTPException(502, "stripe_customer_mismatch")
    return {"customer_id": local.customer_id, "name": remote.get("name"), "mode": "sandbox"}


@router.get("/stripe/customer/payment-methods")
def saved_methods(digest=Depends(owner), db=Depends(database)):
    api = stripe_api()
    local = stripe_customer(db, api, digest)
    if not local:
        return []
    records = provider_call(api.payment_methods.list, {"customer": local.customer_id, "type": "card", "limit": 50})
    return [{"id": item["id"], "brand": (item.get("card") or {}).get("brand"),
             "last4": (item.get("card") or {}).get("last4")}
            for item in records.get("data", [])
            if item.get("livemode") is False and item.get("customer") == local.customer_id]


@router.delete("/stripe/customer/payment-methods/{method_id}")
def detach_method(method_id: str, digest=Depends(owner), db=Depends(database)):
    if not method_id.startswith("pm_") or len(method_id) > 255:
        raise HTTPException(404, "stripe_payment_method_not_found")
    api = stripe_api()
    local = stripe_customer(db, api, digest)
    if not local:
        raise HTTPException(404, "stripe_customer_not_found")
    item = provider_call(api.payment_methods.retrieve, method_id)
    if sandbox_object(item, "pm_") != method_id or item.get("customer") != local.customer_id:
        raise HTTPException(404, "stripe_payment_method_not_found")
    provider_call(api.payment_methods.detach, method_id, {})
    return {"detached": True}


@router.get("/stripe/payments", response_model=list[StripeHistoryResult])
def customer_history(digest=Depends(owner), db=Depends(database)):
    totals = refund_totals()
    entries = db.execute(
        select(StripePayment, Order, func.coalesce(totals.c.total, 0)).join(Order, Order.id == StripePayment.order_id)
        .outerjoin(totals, totals.c.payment_id == StripePayment.id)
        .where(Order.owner_digest == digest, Order.payment_provider == "STRIPE")
        .order_by(StripePayment.created_at.desc()).limit(100)
    )
    return [{**stripe_result(payment), "refunded_minor": refunded, "order_number": order.order_number,
             "product_names": ["Stripe Test Payment"]} for payment, order, refunded in entries]


@router.get("/admin/stripe/payments", dependencies=[Depends(admin)])
def admin_history(status: str | None = None, refund_status: str | None = None,
                  before: str | None = None, db=Depends(database)):
    refunds = refund_totals()
    query = (select(StripePayment, Order.order_number, func.coalesce(refunds.c.total, 0))
             .join(Order, Order.id == StripePayment.order_id)
             .outerjoin(refunds, refunds.c.payment_id == StripePayment.id)
             .where(Order.payment_provider == "STRIPE", StripePayment.mode == "sandbox")
             .order_by(StripePayment.created_at.desc()).limit(100))
    if status:
        query = query.where(StripePayment.status == status)
    if refund_status:
        query = query.where(StripePayment.id.in_(select(StripeRefund.payment_id).where(StripeRefund.status == refund_status)))
    if before:
        try:
            query = query.where(StripePayment.created_at < datetime.fromisoformat(before))
        except ValueError as error:
            raise HTTPException(422, "stripe_invalid_date") from error
    rows = db.execute(query).all()
    totals = {status: (count, amount) for status, count, amount in db.execute(
        select(StripePayment.status, func.count(), func.sum(StripePayment.amount_minor)).group_by(StripePayment.status)
    )}
    paid_count, gross = totals.get("PAID", (0, 0))
    refunded = db.scalar(
        select(func.coalesce(func.sum(refunds.c.total), 0))
        .join(StripePayment, StripePayment.id == refunds.c.payment_id)
        .join(Order, Order.id == StripePayment.order_id)
        .where(StripePayment.mode == "sandbox", StripePayment.status == "PAID", Order.payment_provider == "STRIPE")
    )
    return {
        "mode": "sandbox",
        "gross_minor": gross,
        "refunded_minor": refunded,
        "net_minor": gross - refunded,
        "successful_payments": paid_count,
        "pending_payments": totals.get("PENDING", (0, 0))[0],
        "review_required": totals.get("REVIEW_REQUIRED", (0, 0))[0],
        "payments": [
            {key: value for key, value in {
                **stripe_result(row), "order_number": order_number, "refunded_minor": refunded_amount,
                "intent_id": row.intent_id, "checkout_id": row.checkout_id,
             "charge_id": row.charge_id, "card_brand": row.card_brand, "card_last4": row.card_last4,
             "method_type": row.method_type, "created_at": row.created_at,
            }.items() if key not in {"client_secret", "checkout_url"}}
            for row, order_number, refunded_amount in rows
        ],
    }


@router.get("/admin/payments/{payment_id}/refunds", dependencies=[Depends(admin)])
def get_refunds(payment_id: str, db=Depends(database)):
    payment = db.get(StripePayment, payment_id)
    if not confirmed_charge(payment):
        raise HTTPException(404, "stripe_captured_payment_required")
    return refund_result(payment, refunds_for(db, payment_id))


@router.post("/admin/payments/{payment_id}/refunds", dependencies=[Depends(admin)])
def refund(payment_id: str, body: RefundRequest, db=Depends(database)):
    return issue_refund(db, stripe_api(), payment_id, str(body.request_id), body.amount_minor,
                        body.reason, body.currency)


@webhooks.post("/webhooks/stripe")
async def stripe_webhook(request: Request, db=Depends(database)):
    payload = bytearray()
    async for chunk in request.stream():
        if len(payload) + len(chunk) > 1024 * 1024:
            raise HTTPException(413, "stripe_webhook_too_large")
        payload.extend(chunk)
    event = parse_event(bytes(payload), request.headers.get("Stripe-Signature"))
    return {"result": await run_in_threadpool(process_event, db, event)}
