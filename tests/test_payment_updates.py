from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from starlette.websockets import WebSocketDisconnect

from app.core.auth import digest
from app.core.config import settings
from app.core.database import Base, database
from app.main import app
from app.models import Order, Product, StripePayment
from app.routers import payment_updates

ORIGIN = {"origin": "https://shop.example"}


@pytest.fixture
def client(tmp_path, monkeypatch):
    engine = create_engine(f"sqlite:///{tmp_path / 'ws.db'}")
    Base.metadata.create_all(engine)
    monkeypatch.setattr(payment_updates, "engine", engine)
    monkeypatch.setattr(settings, "frontend_origins", ORIGIN["origin"])
    monkeypatch.setattr(settings, "secure_cookies", False)
    monkeypatch.setattr(settings, "bakong_mode", "mock")
    monkeypatch.setattr(settings, "mock_scenario", "paid")
    monkeypatch.setattr(settings, "verify_interval", 1)

    def dependency():
        with Session(engine, expire_on_commit=False) as db:
            yield db

    app.dependency_overrides[database] = dependency
    with Session(engine) as db:
        db.add(Product(name="Coffee", price=Decimal("1.00"), currency="USD", description="Coffee"))
        db.commit()
    try:
        with TestClient(app) as browser:
            yield browser
    finally:
        app.dependency_overrides.pop(database)
        engine.dispose()


def test_bakong_updates_require_owner_and_origin(client):
    order = client.post("/api/v1/orders", json={"currency": "USD", "items": [{"product_id": 1, "quantity": 1}]}).json()
    payment = client.post(f"/api/v1/orders/{order['id']}/payments/khqr").json()
    path = "/api/v1/updates/bakong/" + payment["payment_id"]
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect(path, headers={"origin": "https://another.example"}):
            pytest.fail()
    with client.websocket_connect(path, headers=ORIGIN) as ws:
        assert ws.receive_json() == {"status": "PENDING"}
        assert ws.receive_json() == {"status": "PAID"}
    assert client.get("/api/v1/payments/" + payment["payment_id"]).json()["transaction_validated"]
    client.cookies.clear()
    for cookie in ("", "x" * 43):
        client.cookies.set("coffee_session", cookie)
        with pytest.raises(WebSocketDisconnect):
            with client.websocket_connect(path, headers=ORIGIN):
                pytest.fail()


def test_stripe_observes_committed_status_without_provider_call(client, monkeypatch):
    monkeypatch.setattr(payment_updates, "stripe_configuration", lambda: ([], []))
    client.cookies.set("coffee_session", "a" * 43)
    with Session(payment_updates.engine) as db:
        db.add(Order(id="order", order_number="123", payment_provider="STRIPE",
                     owner_digest=digest("a" * 43), currency="USD", total_amount=Decimal("1.00")))
        db.add(StripePayment(id="attempt", order_id="order", reference="test", flow="checkout", amount_minor=100))
        db.commit()
        with client.websocket_connect("/api/v1/updates/stripe/order", headers=ORIGIN) as ws:
            assert ws.receive_json() == {"status": "PENDING"}
            db.get(StripePayment, "attempt").status = "PAID"
            db.commit()
            assert ws.receive_json() == {"status": "PAID"}
