from datetime import timedelta
from decimal import Decimal
from urllib.parse import urlsplit
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.database import now
from app.models import Order, StripeCustomer, StripePayment
from app.repositories.order_repository import owned_order
from app.services.stripe_client import provider_call, sandbox_object, stripe_origin
from app.services.transaction_validation import aware

INTENT_STATES = {
    "requires_payment_method", "requires_confirmation", "requires_action", "processing",
    "requires_capture", "succeeded", "canceled",
}
RETRY_WINDOW = timedelta(hours=23)


def owned_stripe_order(db, order_id, digest, lock=False):
    order = owned_order(db, order_id, digest, lock=lock)
    if order.payment_provider != "STRIPE" or order.currency != "USD" or order.total_amount != Decimal("1.00"):
        raise HTTPException(409, "stripe_demo_order_required")
    return order


def stripe_customer(db, api, digest, create=False):
    customer = db.get(StripeCustomer, digest)
    if customer or not create:
        return customer
    remote = provider_call(api.customers.create, {"description": "GM Coffee Sandbox guest"},
                           {"idempotency_key": f"gm-coffee-customer-{digest}"})
    identifier = sandbox_object(remote, "cus_")
    try:
        with db.begin_nested():
            customer = StripeCustomer(owner_digest=digest, customer_id=identifier)
            db.add(customer)
            db.flush()
    except IntegrityError:
        customer = db.get(StripeCustomer, digest, populate_existing=True)
        if customer is None:
            raise
    return customer


def locked_payment(db, payment_id):
    return db.scalar(select(StripePayment).where(StripePayment.id == payment_id)
                     .execution_options(populate_existing=True).with_for_update())


def payment_metadata(payment):
    return {"gm_coffee_payment": payment.id, "gm_coffee_order": payment.order_id,
            "gm_coffee_mode": "sandbox"}


def stripe_result(payment, *, client_secret=None, checkout_url=None):
    return {
        "id": payment.id, "order_id": payment.order_id, "reference": payment.reference,
        "provider": "STRIPE", "mode": payment.mode, "flow": payment.flow, "currency": payment.currency,
        "save_card": payment.save_card,
        "amount": format(Decimal(payment.amount_minor) / 100, ".2f"),
        "status": payment.status, "provider_status": payment.provider_status,
        "transaction_validated": payment.status == "PAID" and payment.verified_at is not None,
        "client_secret": client_secret, "checkout_url": checkout_url,
        "verified_at": payment.verified_at,
    }


def start_payment(db, api, order_id, digest, flow, save_card=False):
    order = owned_stripe_order(db, order_id, digest, lock=True)
    payment = db.scalar(select(StripePayment).where(StripePayment.order_id == order.id))
    if payment is not None and (payment.flow != flow or payment.save_card != save_card):
        raise HTTPException(409, "stripe_order_already_uses_other_flow")
    if payment is None:
        if order.status != "PENDING":
            raise HTTPException(409, "stripe_order_ineligible")
        payment_id = uuid4().hex
        payment = StripePayment(id=payment_id, order_id=order.id, reference=f"S{payment_id[:24]}",
                                flow=flow, save_card=save_card, amount_minor=int(order.total_amount * 100))
        db.add(payment)
    db.commit()
    payment = locked_payment(db, payment.id)
    if payment.status != "PENDING":
        return stripe_result(payment)
    metadata = payment_metadata(payment)
    customer = stripe_customer(db, api, digest, create=True)
    payment.customer_id = customer.customer_id
    options = {"idempotency_key": f"gm-coffee-payment-{payment.id}"}

    if flow == "elements":
        if not payment.intent_id and now() - aware(payment.created_at) >= RETRY_WINDOW:
            raise HTTPException(409, "stripe_attempt_reconciliation_required")
        intent = (provider_call(api.payment_intents.retrieve, payment.intent_id) if payment.intent_id
                  else provider_call(api.payment_intents.create, {
                      "amount": payment.amount_minor, "currency": "usd", "customer": customer.customer_id,
                      "payment_method_types": ["card"], "metadata": metadata,
                      **({"setup_future_usage": "on_session"} if payment.save_card else {}),
                  }, options))
        identifier = sandbox_object(intent, "pi_")
        if not intent_matches(intent, payment) or (payment.intent_id and identifier != payment.intent_id):
            raise HTTPException(502, "stripe_payment_mismatch")
        payment.intent_id = identifier
        payment.provider_status = intent.get("status")
        db.commit()
        return stripe_result(payment, client_secret=intent.get("client_secret") if payment.provider_status in {
            "requires_payment_method", "requires_confirmation", "requires_action"
        } else None)

    if not payment.checkout_id and now() - aware(payment.created_at) >= RETRY_WINDOW:
        raise HTTPException(409, "stripe_attempt_reconciliation_required")
    if payment.checkout_id:
        session = provider_call(api.checkout.sessions.retrieve, payment.checkout_id)
    else:
        url = f"{stripe_origin()}/stripe/{order.id}"
        session = provider_call(api.checkout.sessions.create, {
            "mode": "payment", "customer": customer.customer_id,
            "managed_payments": {"enabled": False},
            "allowed_payment_method_types": ["card"], "adaptive_pricing": {"enabled": False},
            "line_items": [{"quantity": 1, "price_data": {"currency": "usd",
                            "unit_amount": payment.amount_minor, "product_data": {"name": "GM Coffee Sandbox Payment"}}}],
            "success_url": url + "?returned=1", "cancel_url": url + "?canceled=1",
            "client_reference_id": order.id, "metadata": metadata,
            "payment_intent_data": {"metadata": metadata},
        }, options)
    identifier = sandbox_object(session, "cs_test_")
    if not session_matches(session, payment) or (payment.checkout_id and identifier != payment.checkout_id):
        raise HTTPException(502, "stripe_payment_mismatch")
    payment.checkout_id = identifier
    payment.provider_status = session.get("status")
    db.commit()
    checkout_url = session.get("url") if session.get("status") == "open" else None
    if checkout_url:
        parsed = urlsplit(checkout_url)
        if parsed.scheme != "https" or parsed.hostname != "checkout.stripe.com":
            raise HTTPException(502, "stripe_checkout_url_invalid")
    return stripe_result(payment, checkout_url=checkout_url)


def common_fields(remote, payment):
    return (remote.get("livemode") is False and remote.get("customer") == payment.customer_id
            and remote.get("currency") == payment.currency.lower()
            and all((remote.get("metadata") or {}).get(key) == value for key, value in payment_metadata(payment).items()))


def intent_matches(intent, payment):
    return common_fields(intent, payment) and intent.get("amount") == payment.amount_minor


def session_matches(session, payment):
    return (common_fields(session, payment) and session.get("mode") == "payment"
            and session.get("amount_total") == payment.amount_minor
            and session.get("client_reference_id") == payment.order_id)


def reconcile_payment(db, api, payment, order):
    if order.payment_provider != "STRIPE" or payment.mode != "sandbox":
        raise HTTPException(409, "stripe_demo_order_required")
    if payment.status in {"PAID", "REVIEW_REQUIRED"}:
        return payment
    if payment.flow == "checkout":
        if not payment.checkout_id:
            return payment
        session = provider_call(api.checkout.sessions.retrieve, payment.checkout_id)
        if sandbox_object(session, "cs_test_") != payment.checkout_id or not session_matches(session, payment):
            return mark_review(payment, order)
        if session.get("status") == "expired":
            payment.status = order.status = "EXPIRED"
            payment.provider_status = "expired"
            return payment
        if session.get("payment_status") != "paid":
            payment.provider_status = session.get("status")
            return payment
        intent_id = session.get("payment_intent")
        if not isinstance(intent_id, str) or not intent_id.startswith("pi_") or (payment.intent_id and payment.intent_id != intent_id):
            return mark_review(payment, order)
    else:
        intent_id = payment.intent_id
        if not intent_id:
            return payment

    intent = provider_call(api.payment_intents.retrieve, intent_id, {"expand": ["latest_charge"]})
    if sandbox_object(intent, "pi_") != intent_id or not intent_matches(intent, payment):
        return mark_review(payment, order)
    state = intent.get("status")
    if state not in INTENT_STATES:
        raise HTTPException(502, "stripe_unexpected_payment_status")
    payment.intent_id = intent_id
    payment.provider_status = state
    if state == "canceled":
        payment.status = order.status = "CANCELED"
    if state != "succeeded":
        return payment
    if (order.status != "PENDING" or payment.status != "PENDING" or intent.get("amount_received") != payment.amount_minor):
        return mark_review(payment, order)
    charge = intent.get("latest_charge")
    if (not hasattr(charge, "get") or sandbox_object(charge, "ch_") != charge.get("id")
            or charge.get("payment_intent") != intent_id or charge.get("paid") is not True
            or charge.get("captured") is not True or charge.get("amount_captured") != payment.amount_minor
            or charge.get("currency") != payment.currency.lower()):
        return mark_review(payment, order)
    details = charge.get("payment_method_details") or {}
    if details.get("type") != "card":
        return mark_review(payment, order)
    card = details.get("card") or {}
    last4 = card.get("last4")
    payment.charge_id = charge["id"]
    payment.method_type = "card"
    payment.card_brand = card.get("brand")
    payment.card_last4 = last4 if isinstance(last4, str) and len(last4) == 4 and last4.isascii() and last4.isdigit() else None
    payment.status = order.status = "PAID"
    payment.verified_at = now()
    return payment


def mark_review(payment, order):
    payment.status = order.status = "REVIEW_REQUIRED"
    return payment
