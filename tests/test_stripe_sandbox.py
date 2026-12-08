import hashlib
import hmac
import json
import time
from decimal import Decimal
from types import SimpleNamespace
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from pydantic import SecretStr
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.main import app
from app.models import Product, StripePayment, StripeRefund, StripeWebhookEvent
from app.services import stripe_client
from test_checkout import anyio_backend, shop


pytestmark = pytest.mark.anyio
ADMIN = {"Authorization": "Bearer test-token"}


@pytest.fixture
def provider(shop, monkeypatch):
    for name, value in {
        "stripe_secret_key": "sk_test_fixture", "stripe_publishable_key": "pk_test_fixture",
        "stripe_webhook_secret": "whsec_fixture",
    }.items():
        monkeypatch.setattr(settings, name, SecretStr(value))
    monkeypatch.setattr(settings, "stripe_mode", "sandbox")
    _, engine = shop
    with Session(engine) as db:
        db.add(Product(name="Stripe Test Payment", price=Decimal("1.00"), currency="USD",
                       description="Demo", payment_provider="STRIPE"))
        db.commit()
    items, sessions, refunds, customers = {}, {}, {}, []

    def customer(payload, options):
        customers.append(options["idempotency_key"])
        return {"id": f"cus_{len(customers)}", "livemode": False}

    def intent(payload, _options=None):
        identifier = f"pi_{len(items) + 1}"
        obj = {"id": identifier, "livemode": False, "status": "requires_payment_method",
               "client_secret": "fixture_secret", **payload}
        items[identifier] = obj
        return obj

    def session(payload, _options):
        assert payload["managed_payments"] == {"enabled": False}
        assert payload["allowed_payment_method_types"] == ["card"]
        assert "payment_method_types" not in payload
        identifier = f"cs_test_{len(sessions) + 1}"
        obj = {"id": identifier, "livemode": False, "status": "open", "payment_status": "unpaid",
               "url": "https://checkout.stripe.com/test", "amount_total": 100, "currency": "usd", **payload}
        sessions[identifier] = obj
        return obj

    def refund(payload, _options):
        key = f"re_{len(refunds) + 1}"
        obj = {"id": key, "status": "succeeded", "currency": "usd", "charge": "ch_" + payload["payment_intent"], **payload}
        refunds[key] = obj
        return obj

    api = SimpleNamespace(
        customers=SimpleNamespace(create=customer),
        payment_intents=SimpleNamespace(create=intent, retrieve=lambda key, *_: items[key]),
        checkout=SimpleNamespace(sessions=SimpleNamespace(create=session, retrieve=sessions.__getitem__)),
        refunds=SimpleNamespace(create=refund, retrieve=refunds.__getitem__,
                                list=lambda params: {"data": [item for item in refunds.values()
                                                             if item["charge"] == params["charge"]]}),
    )
    for mod in ("stripe_payments", "stripe_webhook"):
        monkeypatch.setattr(f"app.{('routers' if mod == 'stripe_payments' else 'services')}.{mod}.stripe_api", lambda: api)
    return SimpleNamespace(intent=intent, items=items, sessions=sessions, customers=customers, refunds=refunds)


async def create_order(client, *, product_id=2, currency="USD", quantity=1):
    return await client.post("/api/v1/orders", json={"currency": currency, "items": [{"product_id": product_id, "quantity": quantity}]})


def capture(intent):
    intent.update(status="succeeded", amount_received=100, latest_charge={
        "id": "ch_" + intent["id"], "livemode": False, "payment_intent": intent["id"],
        "paid": True, "captured": True, "amount_captured": 100, "currency": "usd",
        "payment_method_details": {"type": "card", "card": {"brand": "visa", "last4": "4242"}},
    })
    return intent


def signed_event(event_id, kind, obj, *, live=False):
    payload = json.dumps({"object": "event", "id": event_id, "type": kind, "livemode": live,
                          "data": {"object": obj}}).encode()
    timestamp = int(time.time())
    signature = hmac.new(b"whsec_fixture", str(timestamp).encode() + b"." + payload, hashlib.sha256).hexdigest()
    return {"content": payload, "headers": {"Stripe-Signature": f"t={timestamp},v1={signature}"}}


async def start(client, flow="elements"):
    response = await create_order(client)
    assert response.status_code == 201, response.text
    order = response.json()
    path = "/api/v1/orders/" + order["id"] + "/payments/stripe"
    response = await client.post(path, json={"flow": flow})
    assert response.status_code == 200, response.text
    return path, response.json()


async def test_checkout_ownership_and_sandbox_only(shop, provider):
    client, _ = shop
    assert (await create_order(client, quantity=2)).status_code == 422
    path, attempt = await start(client, "checkout")
    assert attempt["checkout_url"].startswith("https://checkout.stripe.com/")
    assert (await client.post(path.removesuffix("stripe") + "khqr")).status_code == 409
    assert (await client.post(path, json={"flow": "elements"})).status_code == 409
    assert (await client.post(path + "/verify")).json()["status"] == "PENDING"
    session = provider.sessions["cs_test_1"]
    intent = capture(provider.intent({"amount": 100, "currency": "usd", "metadata": session["metadata"], "customer": session["customer"]}))
    session.update(status="complete", payment_status="paid", payment_intent=intent["id"])
    result = (await client.post(path + "/verify")).json()
    assert result["status"] == "PAID" and result["transaction_validated"] is True
    assert result["mode"] == "sandbox"
    assert (await client.get("/api/v1/stripe/payments")).json()[0]["reference"] == attempt["reference"]
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as stranger:
        assert (await stranger.get(path)).status_code == 401
        assert (await stranger.get("/api/v1/stripe/payments")).status_code == 401
    assert (await client.get("/api/v1/transactions/summary", headers=ADMIN)).json()["total_orders"] == 0
    assert (await client.get("/api/v1/admin/stripe/payments", headers=ADMIN)).json()["gross_minor"] == 100


@pytest.mark.parametrize(("key", "bad"), [("amount", 101), ("currency", "khr"), ("metadata", {}), ("amount_received", 99)])
async def test_provider_mismatches(shop, provider, key, bad):
    client, _ = shop
    path, _ = await start(client)
    intent = capture(provider.items["pi_1"])
    intent[key] = bad
    result = (await client.post(path + "/verify")).json()
    assert result["status"] == "REVIEW_REQUIRED" and result["transaction_validated"] is False


async def test_signed_webhook_duplicate_stale_failure_and_live_rejection(shop, provider):
    client, engine = shop
    path, attempt = await start(client)
    assert attempt["client_secret"] == "fixture_secret"
    intent = provider.items["pi_1"]
    intent["status"] = "requires_action"
    response = (await client.post(path + "/verify")).json()
    assert response["status"] == "PENDING" and response["provider_status"] == "requires_action"
    assert (await client.post("/webhooks/stripe", content=b"{}", headers={"Stripe-Signature": "bad"})).status_code == 400
    capture(intent)
    assert (await client.post("/webhooks/stripe", **signed_event("evt_live", "payment_intent.succeeded", intent, live=True))).status_code == 400
    event = signed_event("evt_success", "payment_intent.succeeded", intent)
    assert (await client.post("/webhooks/stripe", **event)).json() == {"result": "received"}
    assert (await client.post("/webhooks/stripe", **event)).json() == {"result": "duplicate"}
    assert (await client.post("/webhooks/stripe", **signed_event("evt_late", "payment_intent.payment_failed", intent))).status_code == 200
    assert (await client.get(path)).json()["transaction_validated"] is True
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(StripeWebhookEvent)) == 2
        assert db.scalar(select(func.count()).select_from(StripePayment)) == 1


async def test_refunds_partial_full_and_idempotency(shop, provider):
    client, engine = shop
    for index in (1, 2):
        path, attempt = await start(client)
        capture(provider.items[f"pi_{index}"])
        assert (await client.post(path + "/verify")).json()["status"] == "PAID"
        route = f"/api/v1/admin/payments/{attempt['id']}/refunds"
        body = {"request_id": str(uuid4()), "currency": "USD", "amount_minor": 25 if index == 1 else None}
        assert (await client.post(route, json=body)).status_code == 401
        result = await client.post(route, json=body, headers=ADMIN)
        assert result.status_code == 200, result.text
        assert result.json()["remaining_minor"] == (75 if index == 1 else 0)
        assert (await client.post(route, json=body, headers=ADMIN)).json()["refunded_minor"] == (25 if index == 1 else 100)
        assert (await client.post(route, json={**body, "request_id": str(uuid4()), "amount_minor": 101}, headers=ADMIN)).status_code == 409
    assert len(provider.customers) == 1
    assert len(provider.refunds) == 2
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(StripeRefund)) == 2


async def test_missing_and_live_key_rejected(monkeypatch):
    monkeypatch.setattr(settings, "stripe_secret_key", SecretStr(""))
    assert "STRIPE_SECRET_KEY" in stripe_client.stripe_configuration()[0]
    monkeypatch.setattr(settings, "stripe_secret_key", SecretStr("sk_live_fixture"))
    assert "STRIPE_SECRET_KEY" in stripe_client.stripe_configuration()[1]

async def test_provider_wrong_environment_and_decline_remain_unpaid(shop, provider):
    client, _ = shop
    path, _ = await start(client)
    intent = provider.items["pi_1"]
    intent["last_payment_error"] = {"code": "card_declined"}
    result = (await client.post(path + "/verify")).json()
    assert result["status"] == "PENDING" and not result["transaction_validated"]
    capture(intent)["livemode"] = True
    assert (await client.post(path + "/verify")).status_code == 502
    assert (await client.get(path)).json()["status"] == "PENDING"


async def test_webhook_retries_when_authoritative_response_unavailable(shop, provider):
    client, engine = shop
    path, _ = await start(client)
    intent = capture(provider.items["pi_1"])
    intent["status"] = "unrecognized_status"
    event = signed_event("evt_retry", "payment_intent.succeeded", intent)
    assert (await client.post("/webhooks/stripe", **event)).status_code == 502
    with Session(engine) as db:
        assert db.get(StripeWebhookEvent, "evt_retry") is None
    capture(intent)
    assert (await client.post("/webhooks/stripe", **event)).json()["result"] == "received"
    assert (await client.get(path)).json()["status"] == "PAID"


async def test_refund_event_can_precede_checkout_completion_event(shop, provider):
    client, _ = shop
    path, attempt = await start(client, "checkout")
    session = provider.sessions["cs_test_1"]
    intent = capture(provider.intent({"amount": 100, "currency": "usd", "metadata": session["metadata"], "customer": session["customer"]}))
    session.update(status="complete", payment_status="paid", payment_intent=intent["id"])
    refund = {"id": "re_external", "status": "succeeded", "currency": "usd", "amount": 25,
              "payment_intent": intent["id"], "charge": intent["latest_charge"]["id"]}
    provider.refunds[refund["id"]] = refund
    response = await client.post("/webhooks/stripe", **signed_event("evt_refund_first", "refund.created", refund))
    assert response.status_code == 200, response.text
    assert (await client.get(path)).json()["status"] == "PAID"
    route = f"/api/v1/admin/payments/{attempt['id']}/refunds"
    assert (await client.get(route, headers=ADMIN)).json()["remaining_minor"] == 75


async def test_stripe_refund_reporting_keeps_payment_and_real_revenue_separate(shop, provider):
    client, _ = shop
    path, payment = await start(client)
    assert payment["status"] == "PENDING" and payment["verified_at"] is None
    assert payment["transaction_validated"] is False
    capture(provider.items["pi_1"])
    assert (await client.post(path + "/verify")).json()["status"] == "PAID"
    route = f"/api/v1/admin/payments/{payment['id']}/refunds"
    assert (await client.post(route, json={"request_id": str(uuid4()), "amount_minor": 25}, headers=ADMIN)).status_code == 200
    customer = (await client.get(path)).json()
    assert customer["status"] == "PAID" and customer["refunded_minor"] == 25
    assert (await client.get("/api/v1/stripe/payments")).json()[0]["refunded_minor"] == 25
    report = (await client.get("/api/v1/admin/stripe/payments", headers=ADMIN)).json()
    assert (report["gross_minor"], report["refunded_minor"], report["net_minor"]) == (100, 25, 75)
    assert "client_secret" not in report["payments"][0]
    legacy = (await client.get("/api/v1/transactions/summary", headers=ADMIN)).json()
    assert Decimal(legacy["usd_revenue"]) == Decimal(legacy["khr_revenue"]) == 0


async def test_customer_write_origin_and_webhook_shape(shop, provider):
    client, _ = shop
    path, _ = await start(client)
    response = await client.post(path + "/verify", headers={"Origin": "http://untrusted.invalid"})
    assert response.status_code == 403
    assert (await client.post(path + "/verify", headers={"Origin": "http://127.0.0.1:3000"})).status_code == 200
    malformed = signed_event("evt_bad_shape", "payment_intent.succeeded", [])
    assert (await client.post("/webhooks/stripe", **malformed)).status_code == 400
    assert (await client.get(path)).json()["status"] == "PENDING"


async def test_expired_checkout_event_does_not_fulfill(shop, provider):
    client, _ = shop
    path, _ = await start(client, "checkout")
    session = provider.sessions["cs_test_1"]
    session["status"] = "expired"
    response = await client.post("/webhooks/stripe", **signed_event("evt_expired", "checkout.session.expired", session))
    assert response.status_code == 200
    result = (await client.get(path)).json()
    assert result["status"] == "EXPIRED" and result["verified_at"] is None and not result["transaction_validated"]


async def test_cancel_webhook_marks_unpaid_payment_only(shop, provider):
    client, _ = shop
    path, _ = await start(client)
    intent = provider.items["pi_1"]
    intent["status"] = "canceled"
    event = signed_event("evt_canceled", "payment_intent.canceled", intent)
    assert (await client.post("/webhooks/stripe", **event)).json()["result"] == "received"
    result = (await client.get(path)).json()
    assert result["status"] == "CANCELED" and not result["transaction_validated"]
    assert result["verified_at"] is None


async def test_checkout_completed_and_refund_updates_reconcile_current_provider_state(shop, provider):
    client, _ = shop
    path, _ = await start(client, "checkout")
    session = provider.sessions["cs_test_1"]
    intent = capture(provider.intent({
        "amount": 100, "currency": "usd", "metadata": session["metadata"], "customer": session["customer"],
    }))
    session.update(status="complete", payment_status="paid", payment_intent=intent["id"])
    assert (await client.post("/webhooks/stripe", **signed_event(
        "evt_completed", "checkout.session.completed", session,
    ))).status_code == 200
    refund = {
        "id": "re_webhook_status", "status": "pending", "currency": "usd", "amount": 25,
        "payment_intent": intent["id"], "charge": intent["latest_charge"]["id"],
    }
    provider.refunds[refund["id"]] = refund
    assert (await client.post("/webhooks/stripe", **signed_event(
        "evt_refund_pending", "refund.created", refund,
    ))).status_code == 200
    assert (await client.get(path)).json()["refunded_minor"] == 0
    refund["status"] = "succeeded"
    assert (await client.post("/webhooks/stripe", **signed_event(
        "evt_refund_updated", "refund.updated", refund,
    ))).status_code == 200
    assert (await client.post("/webhooks/stripe", **signed_event(
        "evt_charge_refunded", "charge.refunded", intent["latest_charge"],
    ))).status_code == 200
    recorded = (await client.get(path)).json()
    assert recorded["refunded_minor"] == 25 and recorded["status"] == "PAID"


def test_openapi_examples_never_confuse_refund_or_decline_with_initial_verification():
    route = app.openapi()["paths"]["/api/v1/orders/{order_id}/payments/stripe"]["get"]
    examples = route["responses"]["200"]["content"]["application/json"]["examples"]
    assert examples["processing"]["value"].get("verified_at") is None
    assert examples["declined_retryable"]["value"]["status"] == "PENDING"
    assert not examples["expired"]["value"]["transaction_validated"]
    assert examples["fully_refunded"]["value"]["status"] == "PAID"
    assert examples["fully_refunded"]["value"]["refunded_minor"] == 100
