from sqlalchemy import or_, select
from fastapi import HTTPException

from app.core.database import now
from app.models import StripePayment, StripeRefund
from app.services.stripe_client import provider_call
from app.services.stripe_payments import RETRY_WINDOW, locked_payment
from app.services.transaction_validation import aware

REFUND_STATES = {"pending", "requires_action", "succeeded", "failed", "canceled"}


def refunds_for(db, payment_id):
    return list(db.scalars(select(StripeRefund).where(StripeRefund.payment_id == payment_id)
                           .order_by(StripeRefund.created_at.desc(), StripeRefund.id.desc())))


def refundable(payment, rows):
    return payment.amount_minor - sum(row.amount_minor for row in rows if row.status not in {"failed", "canceled"})


def refund_result(payment, rows):
    return {
        "mode": "sandbox",
        "remaining_minor": max(0, refundable(payment, rows)),
        "refunded_minor": sum(row.amount_minor for row in rows if row.status == "succeeded"),
        "refunds": [
            {"id": row.id, "provider_id": row.provider_id, "amount_minor": row.amount_minor,
             "currency": row.currency, "reason": row.reason, "status": row.status,
             "created_at": row.created_at}
            for row in rows
        ],
    }


def confirmed_charge(payment):
    return payment and payment.mode == "sandbox" and payment.status == "PAID" and payment.intent_id and payment.charge_id


def apply_refund(db, payment, remote):
    identifier = remote.get("id")
    state = remote.get("status")
    amount = remote.get("amount")
    if (not isinstance(identifier, str) or not identifier.startswith("re_") or remote.get("livemode") is True
            or remote.get("charge") != payment.charge_id or remote.get("payment_intent") != payment.intent_id
            or remote.get("currency") != "usd" or type(amount) is not int or not 0 < amount <= payment.amount_minor
            or state not in REFUND_STATES):
        raise HTTPException(502, "stripe_refund_mismatch")
    local_id = (remote.get("metadata") or {}).get("gm_coffee_refund")
    match = StripeRefund.provider_id == identifier
    if isinstance(local_id, str) and 0 < len(local_id) <= 36:
        match = or_(match, StripeRefund.id == local_id)
    row = db.scalar(select(StripeRefund).where(match))
    if row is None:
        # Dashboard or CLI created the refund. The trusted charge and intent tie it to this payment.
        row = StripeRefund(id=identifier_to_local(identifier), payment_id=payment.id, amount_minor=amount,
                           currency="USD", reason=remote.get("reason"))
        db.add(row)
    if row.payment_id != payment.id or row.amount_minor != amount or row.provider_id not in (None, identifier):
        raise HTTPException(502, "stripe_refund_mismatch")
    row.provider_id = identifier
    row.status = state
    return row


def identifier_to_local(identifier):
    from uuid import NAMESPACE_URL, uuid5
    return str(uuid5(NAMESPACE_URL, "gm-coffee-stripe-refund:" + identifier))


def issue_refund(db, api, payment_id, request_id, amount_minor, reason, currency):
    payment = locked_payment(db, payment_id)
    if not confirmed_charge(payment):
        raise HTTPException(409, "stripe_captured_payment_required")
    if currency != payment.currency:
        raise HTTPException(422, "stripe_refund_currency_mismatch")
    existing = db.get(StripeRefund, request_id, populate_existing=True)
    if existing is None:
        available = refundable(payment, refunds_for(db, payment_id))
        amount = amount_minor if amount_minor is not None else available
        if not 0 < amount <= available:
            raise HTTPException(409, "stripe_refund_exceeds_remaining")
        existing = StripeRefund(id=request_id, payment_id=payment_id, amount_minor=amount, reason=reason,
                                currency="USD")
        db.add(existing)
        db.commit()  # Persist the reservation even if the subsequent provider response is lost.
    elif (existing.payment_id != payment_id or existing.reason != reason
          or (amount_minor is not None and amount_minor != existing.amount_minor)):
        raise HTTPException(409, "stripe_refund_idempotency_conflict")

    payment = locked_payment(db, payment_id)
    existing = db.get(StripeRefund, request_id, populate_existing=True)
    if existing.provider_id:
        remote = provider_call(api.refunds.retrieve, existing.provider_id)
    elif existing.status == "submitting":
        if now() - aware(existing.created_at) >= RETRY_WINDOW:
            raise HTTPException(409, "stripe_refund_reconciliation_required")
        payload = {"payment_intent": payment.intent_id, "amount": existing.amount_minor,
                   "metadata": {"gm_coffee_refund": existing.id}}
        if existing.reason:
            payload["reason"] = existing.reason
        try:
            remote = provider_call(api.refunds.create, payload, {"idempotency_key": f"gm-coffee-refund-{existing.id}"})
        except HTTPException as error:
            if error.detail == "stripe_request_rejected":
                existing.status = "failed"
                db.commit()
            raise
        if (remote.get("metadata") or {}).get("gm_coffee_refund") != existing.id:
            raise HTTPException(502, "stripe_refund_mismatch")
    else:
        return refund_result(payment, refunds_for(db, payment_id))
    if apply_refund(db, payment, remote).id != existing.id:
        raise HTTPException(502, "stripe_refund_mismatch")
    db.commit()
    return refund_result(payment, refunds_for(db, payment_id))


def payment_for_charge(db, charge):
    return db.scalar(select(StripePayment).where(StripePayment.charge_id == charge)
                     .execution_options(populate_existing=True).with_for_update())
