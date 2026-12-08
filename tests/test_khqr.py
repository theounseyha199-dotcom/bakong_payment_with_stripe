import binascii
import hashlib
from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest
from app.services.khqr_service import KHQRService


def generate(currency="USD", amount="5.00", account="coffee@demo"):
    created = datetime(2026, 1, 1, tzinfo=UTC)
    return KHQRService.generate(account, "Classroom Coffee", "Phnom Penh",
                                currency, Decimal(amount), "BILL1", created,
                                created + timedelta(minutes=3))


def decode(payload):
    tags = {}
    while payload:
        tag, length = payload[:2], int(payload[2:4])
        assert tag not in tags and len(payload) >= 4 + length
        tags[tag], payload = payload[4:4 + length], payload[4 + length:]
    return tags


@pytest.mark.parametrize(("currency", "amount", "code", "encoded"),
                         [("USD", "5", "840", "5.00"), ("KHR", "20000", "116", "20000")])
def test_khqr(currency, amount, code, encoded):
    payload = generate(currency, amount)
    fields = decode(payload)
    assert fields["00"] == "01" and fields["01"] == "12"
    assert fields["53"] == code and fields["54"] == encoded
    assert decode(fields["29"])["00"] == "coffee@demo"
    assert decode(fields["62"])["01"] == "BILL1"
    timestamps = decode(fields["99"])
    assert int(timestamps["01"]) - int(timestamps["00"]) == 180000
    assert fields["63"] == f"{binascii.crc_hqx(payload[:-4].encode(), 65535):04X}"
    assert KHQRService.md5(payload) == hashlib.md5(payload.encode()).hexdigest()


@pytest.mark.parametrize("kwargs", [
    {"amount": "0"}, {"amount": "-1"}, {"amount": "NaN"}, {"amount": "0.001"},
    {"currency": "KHR", "amount": "100.01"}, {"currency": "EUR"}, {"account": "invalid"},
])
def test_invalid(kwargs):
    with pytest.raises(ValueError):
        generate(**kwargs)


def test_png():
    assert KHQRService.png(generate()).startswith(b"\x89PNG\r\n\x1a\n")


def test_individual_usd_one_cent_payload():
    payload = generate(amount="0.01")
    fields = decode(payload)
    assert "29" in fields and "30" not in fields
    assert fields["54"] == "0.01"
    assert KHQRService.png(payload).startswith(b"\x89PNG\r\n\x1a\n")
