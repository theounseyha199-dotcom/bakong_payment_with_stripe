from datetime import UTC, datetime, timedelta
from decimal import Decimal
from types import SimpleNamespace
import pytest
from app.services.transaction_validation import validate_transaction


@pytest.mark.parametrize(("changes", "reason"), [
    ({}, None), ({"amount": Decimal("4.99")}, "wrong_amount"),
    ({"amount": Decimal("5.01")}, "wrong_amount"),
    ({"currency": "KHR"}, "wrong_currency"),
    ({"toAccountId": "another@bank"}, "wrong_receiver"), ({"hash": "bad"}, "invalid_hash"),
])
def test_validation(changes, reason):
    at = datetime.now(UTC)
    payment = SimpleNamespace(receiver_account="coffee@bank", currency="USD",
                              expected_amount=Decimal("5"), created_at=at,
                              expires_at=at + timedelta(minutes=2), status="PENDING")
    order = SimpleNamespace(status="PENDING")
    values = dict(hash="a" * 64, currency="USD", amount=Decimal("5"), toAccountId="coffee@bank")
    transaction = SimpleNamespace(**(values | changes))
    assert validate_transaction(transaction, payment, order, at) == reason
    assert validate_transaction(transaction, payment, order, payment.expires_at) == (reason or "outside_payment_window")
