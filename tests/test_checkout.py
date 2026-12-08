from decimal import Decimal
import asyncio
import binascii
import hashlib
import json
from datetime import timedelta
import pytest
from httpx import ASGITransport, AsyncClient
from pydantic import SecretStr
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import Base, database, now
from app.main import app
from app.models import Order, Payment, Product, TransactionRecord
from app.services.bakong_client import ProviderTransaction


pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
async def shop(tmp_path, monkeypatch):
    engine = create_engine(f"sqlite:///{tmp_path / 'test.sqlite'}")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        db.add(Product(name="Iced Latte", price=Decimal("5.00"), currency="USD", description="Milk"))
        db.commit()

    def dependency():
        with Session(engine, expire_on_commit=False) as db:
            yield db

    monkeypatch.setattr(settings, "bakong_mode", "mock")
    monkeypatch.setattr(settings, "secure_cookies", False)
    monkeypatch.setattr(settings, "admin_token", SecretStr("test-token"))
    app.dependency_overrides[database] = dependency
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            yield client, engine
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


async def checkout(client, currency="USD", product_id=1):
    order = await client.post("/api/v1/orders", json={"currency": currency, "items": [{"product_id": product_id, "quantity": 1}]})
    assert order.status_code == 201
    order_path = "/api/v1/orders/" + order.json()["id"]
    qr_path = order_path + "/payments/khqr"
    first = (await client.post(qr_path)).json()
    assert (await client.post(qr_path)).json() == first
    assert hashlib.md5(first["qr_string"].encode(), usedforsecurity=False).hexdigest() == first["md5"]
    assert (await client.get(first["qr_image_url"])).content.startswith(b"\x89PNG")
    return first, order_path


@pytest.mark.parametrize(("scenario", "status", "order_status"), [
    ("pending", "PENDING", "PENDING"), ("paid", "PAID", "PAID"),
    ("mismatch", "REVIEW_REQUIRED", "REVIEW_REQUIRED"),
])
async def test_checkout(shop, monkeypatch, scenario, status, order_status):
    client, _ = shop
    monkeypatch.setattr(settings, "mock_scenario", scenario)
    payment, order_path = await checkout(client)
    verify_path = f"/api/v1/payments/{payment['payment_id']}/verify"
    assert (await client.post(verify_path)).json()["status"] == status
    assert (await client.get(order_path)).json()["status"] == order_status
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as stranger:
        assert (await stranger.get(order_path)).status_code == 401
    assert (await client.get("/api/v1/transactions")).status_code == 401
    if status == "PAID":
        assert (await client.post(verify_path)).json()["status"] == "PAID"
        history = (await client.get("/api/v1/transactions", headers={"Authorization": "Bearer test-token"})).json()
        assert len(history) == 1
        assert history[0]["mode"] == "mock"
        assert history[0]["payment_id"] == payment["payment_id"]


async def test_expiration(shop, monkeypatch):
    client, engine = shop
    monkeypatch.setattr(settings, "mock_scenario", "paid")
    payment, order_path = await checkout(client)
    with Session(engine) as db:
        db.get(Payment, payment["payment_id"]).expires_at = now() - timedelta(seconds=1)
        db.commit()
    assert (await client.get(order_path + "/payment")).json()["status"] == "EXPIRED"
    assert (await client.post(f"/api/v1/payments/{payment['payment_id']}/verify")).json()["status"] == "REVIEW_REQUIRED"
    assert (await client.get(order_path)).json()["status"] != "PAID"


async def test_cross_order_duplicate(shop, monkeypatch):
    client, _ = shop
    def fixed_transaction(payment):
        return ProviderTransaction(hash="a" * 64, fromAccountId="payer@demo",
                                   toAccountId=payment.receiver_account, currency="USD", amount="5")
    monkeypatch.setattr("app.services.payment_service.lookup", fixed_transaction)
    first, _ = await checkout(client)
    second, order_path = await checkout(client)
    assert (await client.post(f"/api/v1/payments/{first['payment_id']}/verify")).json()["status"] == "PAID"
    result = (await client.post(f"/api/v1/payments/{second['payment_id']}/verify")).json()
    assert result["review_reason"] == "duplicate_transaction"
    assert (await client.get(order_path)).json()["status"] == "REVIEW_REQUIRED"


@pytest.mark.parametrize(("scenario", "http_status"), [
    ("timeout", 504), ("unauthorized", 502), ("rate_limit", 429),
])
async def test_verification_error_keeps_pending(shop, monkeypatch, scenario, http_status):
    client, _ = shop
    monkeypatch.setattr(settings, "mock_scenario", scenario)
    payment, order_path = await checkout(client)
    payment_path = f"/api/v1/payments/{payment['payment_id']}"
    assert (await client.post(payment_path + "/verify")).status_code == http_status
    assert (await client.get(payment_path)).json()["status"] == "PENDING"
    assert (await client.get(order_path)).json()["status"] == "PENDING"


@pytest.mark.parametrize(("currency", "amount", "code"), [
    ("USD", "0.01", "840"), ("KHR", "100", "116"),
])
@pytest.mark.parametrize("outcome", ["valid", "wrong_amount", "wrong_currency", "wrong_receiver"])
async def test_individual_real_mode_uses_stored_md5(shop, monkeypatch, currency, amount, code, outcome):
    from httpx import MockTransport, Response
    from app.services import payment_service
    from app.services.bakong_client import BakongClient

    client, engine = shop
    with Session(engine) as db:
        product = db.get(Product, 1)
        product.name = "KHQR Test Payment"
        product.price = Decimal(amount)
        product.currency = currency
        db.commit()

    values = {
        "bakong_mode": "real",
        "bakong_api_base_url": "https://api-bakong.nbc.gov.kh",
        "bakong_api_token": SecretStr("fixture-token"),
        "bakong_account_id": "coffee@demo",
        "bakong_merchant_name": "Coffee Shop",
        "bakong_merchant_city": "Takeo",
        "bakong_merchant_id": "",
        "bakong_acquiring_bank": "",
    }
    for key, value in values.items():
        monkeypatch.setattr(settings, key, value)
    monkeypatch.setattr(payment_service, "provider_available_at", 0.0)
    catalog = (await client.get("/api/v1/products", params={"currency": currency})).json()
    assert catalog[0]["name"] == "KHQR Test Payment"
    assert Decimal(catalog[0]["price"]) == Decimal(amount)
    payment, order_path = await checkout(client, currency)
    assert payment["mode"] == "real"
    assert payment["status"] == "PENDING"
    assert payment["amount"] == amount and payment["currency"] == currency
    assert payment["receiver_account"] == "coffee@demo"
    assert payment["qr_string"].startswith("00020101021229")
    payload = payment["qr_string"]
    assert f"5303{code}54{len(amount):02d}{amount}" in payload
    assert payload.endswith(f"{binascii.crc_hqx(payload[:-4].encode(), 0xFFFF):04X}")
    received_amount = str(Decimal(amount) + 1) if outcome == "wrong_amount" else amount
    received_currency = {"USD": "KHR", "KHR": "USD"}[currency] if outcome == "wrong_currency" else currency
    receiver = "wrong@demo" if outcome == "wrong_receiver" else "coffee@demo"
    expected_status = "PAID" if outcome == "valid" else "REVIEW_REQUIRED"
    requests = []

    def respond(request):
        requests.append(request)
        assert request.url == "https://api-bakong.nbc.gov.kh/v1/check_transaction_by_md5"
        assert request.headers["Authorization"] == "Bearer fixture-token"
        assert json.loads(request.content) == {"md5": payment["md5"]}
        if len(requests) == 1:
            return Response(200, json={
                "responseCode": 1, "errorCode": 1, "responseMessage": "Not found", "data": None,
            })
        return Response(200, json={
            "responseCode": 0, "responseMessage": "Mock provider success",
            "data": {"hash": "c" * 64, "fromAccountId": "payer@demo", "toAccountId": receiver,
                     "currency": received_currency, "amount": received_amount},
        })

    monkeypatch.setattr(payment_service, "BakongClient",
                        lambda url, token: BakongClient(url, token, MockTransport(respond)))
    path = f"/api/v1/payments/{payment['payment_id']}/verify"
    pending = (await client.post(path)).json()
    assert pending["status"] == "PENDING" and not pending["transaction_validated"]
    with Session(engine) as db:
        db.get(Payment, payment["payment_id"]).next_verify_at = None
        db.commit()
    monkeypatch.setattr(payment_service, "provider_available_at", 0.0)
    verified = (await client.post(path)).json()
    assert verified["status"] == expected_status
    assert verified["transaction_validated"] == (expected_status == "PAID")
    assert verified["review_reason"] == (None if outcome == "valid" else outcome)
    assert (await client.post(path)).json() == verified
    assert (await client.get(order_path)).json()["status"] == expected_status
    records = (await client.get("/api/v1/transactions",
                                headers={"Authorization": "Bearer test-token"})).json()
    assert len(requests) == 2 and len(records) == 1
    assert records[0]["transaction_hash"] == "c" * 64
    with Session(engine) as db:
        stored = db.get(Payment, payment["payment_id"])
        assert stored.expected_amount == Decimal(amount) and stored.qr_md5 == payment["md5"]
        assert db.get(Order, stored.order_id).status == expected_status
        record = db.scalars(select(TransactionRecord)).one()
        assert record.amount == Decimal(received_amount) and record.currency == received_currency


async def test_two_currency_attempts_have_distinct_identity(shop):
    client, engine = shop
    with Session(engine) as db:
        db.add(Product(name="KHQR Test Payment", price=Decimal("100"), currency="KHR", description="Demo"))
        db.commit()
    usd, _ = await checkout(client)
    khr, _ = await checkout(client, "KHR", 2)
    for field in ("order_id", "payment_id", "payment_reference", "md5", "qr_string"):
        assert usd[field] != khr[field]
    assert (await client.post("/api/v1/orders", json={
        "currency": "USD", "items": [{"product_id": 2, "quantity": 1}],
    })).status_code == 422
    assert b'id="test-options"' in (await client.get("/")).content


async def test_currency_attempt_cannot_cross_environment(shop, monkeypatch):
    client, _ = shop
    payment, _ = await checkout(client)
    monkeypatch.setattr(settings, "bakong_mode", "real")
    assert (await client.get(payment["qr_image_url"])).status_code == 409
    result = await client.post(f"/api/v1/payments/{payment['payment_id']}/verify")
    assert result.status_code == 503
    assert (await client.get(f"/api/v1/payments/{payment['payment_id']}")).json()["status"] == "PENDING"


async def test_concurrent_verification_during_provider_lookup(shop, monkeypatch):
    from threading import Event
    client, engine = shop
    payment, _ = await checkout(client)
    started, release = Event(), Event()

    def lookup(payment):
        started.set()
        assert release.wait(timeout=5)
        return ProviderTransaction(hash="a" * 64, fromAccountId="payer@demo",
                                   toAccountId=payment.receiver_account, currency="USD", amount="5")

    monkeypatch.setattr("app.services.payment_service.lookup", lookup)
    path = f"/api/v1/payments/{payment['payment_id']}/verify"
    first = asyncio.create_task(client.post(path))
    try:
        assert await asyncio.to_thread(started.wait, 5)
        assert (await client.post(path)).status_code == 429
    finally:
        release.set()
        result = await first
    assert result.json()["status"] == "PAID"
    with Session(engine) as db:
        assert len(list(db.scalars(select(TransactionRecord)))) == 1


async def test_dashboard_summary_and_owner_history(shop, monkeypatch):
    client, engine = shop
    monkeypatch.setattr(settings, "mock_scenario", "paid")
    payment, _ = await checkout(client)
    assert (await client.post(f"/api/v1/payments/{payment['payment_id']}/verify")).json()["status"] == "PAID"
    history = (await client.get("/api/v1/payments")).json()
    assert [entry["payment_reference"] for entry in history] == [payment["payment_reference"]]
    assert history[0]["status"] == "PAID" and history[0]["mode"] == "mock"
    path = "/api/v1/transactions/summary"
    assert (await client.get(path)).status_code == 401
    headers = {"Authorization": "Bearer test-token"}
    summary = (await client.get(path, headers=headers)).json()
    assert summary["total_orders"] == summary["successful_payments"] == 1
    transactions = (await client.get("/api/v1/transactions", headers=headers)).json()
    assert transactions[0]["payment_reference"] == payment["payment_reference"]
    assert transactions[0]["payment_status"] == "PAID"
    assert transactions[0]["order_id"] == payment["order_id"]
    assert transactions[0]["payment_created_at"] and transactions[0]["paid_at"]
    assert (await client.get("/api/v1/transactions")).status_code == 401
    assert Decimal(summary["usd_revenue"]) == Decimal(summary["khr_revenue"]) == 0
    with Session(engine) as db:
        db.get(Payment, payment["payment_id"]).mode = "real"
        db.commit()
    summary = (await client.get(path, headers=headers)).json()
    assert Decimal(summary["usd_revenue"]) == Decimal("5")
    assert Decimal(summary["khr_revenue"]) == 0
    response = await client.options("/api/v1/orders", headers={
        "Origin": "http://127.0.0.1:3000", "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
    })
    assert response.headers["access-control-allow-origin"] == "http://127.0.0.1:3000"
    response = await client.options("/api/v1/orders", headers={
        "Origin": "https://untrusted.invalid", "Access-Control-Request-Method": "POST",
    })
    assert "access-control-allow-origin" not in response.headers


async def test_customer_receipt_is_owner_only_and_uses_saved_payment(shop, monkeypatch):
    client, engine = shop
    monkeypatch.setattr(settings, "mock_scenario", "paid")
    monkeypatch.setattr(settings, "bakong_merchant_name", "Original Cafe")
    payment, order_path = await checkout(client)
    reference = payment["payment_reference"]
    receipt_path = f"/api/v1/payments/receipts/{reference}"

    before = (await client.get(receipt_path)).json()
    assert before["status"] == "PENDING"
    assert before["paid_at"] is None
    assert before["product_names"] == ["Iced Latte"]
    assert before["receiver_name"] == "Original Cafe"
    assert before["order_number"] == (await client.get(order_path)).json()["order_number"]

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as stranger:
        assert (await stranger.get(receipt_path)).status_code == 401
        assert (await stranger.get("/api/v1/payments")).status_code == 401
        await checkout(stranger)
        assert (await stranger.get(receipt_path)).status_code == 404
        history = (await stranger.get("/api/v1/payments")).json()
        assert all(entry["payment_reference"] != reference for entry in history)

    verified = (await client.post(f"/api/v1/payments/{payment['payment_id']}/verify")).json()
    assert verified["status"] == "PAID"
    with Session(engine) as db:
        db.get(Product, 1).price = Decimal("8.00")
        db.commit()
    monkeypatch.setattr(settings, "bakong_merchant_name", "Renamed Cafe")

    paid = (await client.get(receipt_path)).json()
    assert paid["status"] == "PAID" and paid["paid_at"] == verified["paid_at"]
    assert paid["items"] == [{"name": "Iced Latte", "quantity": 1}]
    assert paid["amount"] == "5.00" and paid["receiver_name"] == "Original Cafe"
    assert set(paid) == {
        "order_number", "product_names", "paid_at", "payment_reference", "amount",
        "currency", "status", "mode", "receiver_name", "items",
    }
    assert (await client.get("/api/v1/payments")).json() == [
        {key: value for key, value in paid.items() if key not in {"receiver_name", "items"}}
    ]
    assert (await client.get("/api/v1/transactions")).status_code == 401
