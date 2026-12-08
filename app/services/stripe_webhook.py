from fastapi import HTTPException
from sqlalchemy.dialects.postgresql import insert as postgres_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from app.core.config import settings
from app.models import Order, StripeWebhookEvent
from app.services.stripe_client import provider_call, sandbox_object, sdk, stripe_api, stripe_configuration
from app.services.stripe_payments import locked_payment, reconcile_payment
from app.services.stripe_refunds import apply_refund, confirmed_charge, payment_for_charge

PAYMENT_EVENTS = {
    "checkout.session.completed", "checkout.session.expired", "checkout.session.async_payment_succeeded",
    "checkout.session.async_payment_failed", "payment_intent.succeeded", "payment_intent.payment_failed",
    "payment_intent.canceled",
}
REFUND_EVENTS = {"refund.created", "refund.updated", "refund.failed", "charge.refunded"}


def parse_event(payload, signature):
    missing, invalid = stripe_configuration()
    if invalid or "STRIPE_WEBHOOK_SECRET" in missing:
        raise HTTPException(503, "stripe_webhook_unconfigured")
    stripe = sdk()
    try:
        event = stripe.Webhook.construct_event(payload, signature, settings.stripe_webhook_secret.get_secret_value())
    except (ValueError, stripe.SignatureVerificationError):
        raise HTTPException(400, "stripe_invalid_webhook_signature") from None
    event = event.to_dict()
    if event.get("livemode") is not False:
        raise HTTPException(400, "stripe_webhook_wrong_environment")
    if not isinstance(event.get("id"), str) or not event["id"].startswith("evt_") or len(event["id"]) > 255:
        raise HTTPException(400, "stripe_invalid_webhook_event")
    if not isinstance(event.get("type"), str) or len(event["type"]) > 80:
        raise HTTPException(400, "stripe_invalid_webhook_event")
    return event


def process_event(db, event):
    event_type = event["type"]
    insert = sqlite_insert if db.get_bind().dialect.name == "sqlite" else postgres_insert
    recorded = db.execute(insert(StripeWebhookEvent).values(
        event_id=event["id"], event_type=event_type,
    ).on_conflict_do_nothing(index_elements=[StripeWebhookEvent.event_id]))
    if not recorded.rowcount:
        return "duplicate"

    if event_type in PAYMENT_EVENTS | REFUND_EVENTS:
        data = event.get("data")
        remote = data.get("object") if isinstance(data, dict) else None
        if not isinstance(remote, dict) or (remote.get("metadata") is not None and not isinstance(remote["metadata"], dict)):
            raise HTTPException(400, "stripe_invalid_webhook_event")
        if event_type in PAYMENT_EVENTS:
            payment_event(db, event_type, remote)
        else:
            refund_event(db, event_type, remote)
    db.commit()
    return "received"


def payment_event(db, event_type, remote):
    metadata = remote.get("metadata") or {}
    payment_id = metadata.get("gm_coffee_payment")
    if not isinstance(payment_id, str) or len(payment_id) != 32:
        return
    payment = locked_payment(db, payment_id)
    if payment is None or metadata.get("gm_coffee_order") != payment.order_id or metadata.get("gm_coffee_mode") != "sandbox":
        return
    if event_type.startswith("checkout."):
        expected = payment.checkout_id
    else:
        expected = payment.intent_id
        if payment.flow == "checkout" and payment.checkout_id and not expected:
            # Checkout metadata is copied to the underlying PaymentIntent. Verify the stored session.
            expected = remote.get("id")
    if not expected:
        raise HTTPException(503, "stripe_payment_creation_pending")
    if expected != remote.get("id"):
        return
    order = db.get(Order, payment.order_id)
    reconcile_payment(db, stripe_api(), payment, order)


def refund_event(db, event_type, remote):
    charge = remote.get("id") if event_type == "charge.refunded" else remote.get("charge")
    if not isinstance(charge, str) or not charge.startswith("ch_"):
        return
    payment = payment_for_charge(db, charge)
    api = stripe_api()
    if not confirmed_charge(payment):
        # Checkout may deliver a refund before we have stored the underlying intent or charge.
        intent_id = remote.get("payment_intent")
        if not isinstance(intent_id, str) or not intent_id.startswith("pi_"):
            return
        intent = provider_call(api.payment_intents.retrieve, intent_id)
        if sandbox_object(intent, "pi_") != intent_id:
            return
        metadata = intent.get("metadata") or {}
        payment_id = metadata.get("gm_coffee_payment")
        if not isinstance(payment_id, str) or len(payment_id) != 32:
            return
        payment = locked_payment(db, payment_id)
        if (payment is None or payment.order_id != metadata.get("gm_coffee_order")
                or metadata.get("gm_coffee_mode") != "sandbox"):
            return
        order = db.get(Order, payment.order_id)
        reconcile_payment(db, api, payment, order)
        if not confirmed_charge(payment):
            raise HTTPException(503, "stripe_payment_reconciliation_pending")
        if payment.intent_id != intent_id or payment.charge_id != charge:
            return
    if event_type == "charge.refunded":
        response = provider_call(api.refunds.list, {"charge": charge, "limit": 100})
        for item in response.get("data", []):
            apply_refund(db, payment, item)
    else:
        refund_id = remote.get("id")
        if not isinstance(refund_id, str) or not refund_id.startswith("re_"):
            return
        apply_refund(db, payment, provider_call(api.refunds.retrieve, refund_id))
