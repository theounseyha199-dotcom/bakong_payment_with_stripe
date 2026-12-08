import json
from decimal import Decimal
import httpx
import pytest
from app.services.bakong_client import BakongClient, LookupError


def test_contract():
    def respond(request):
        assert request.method == "POST"
        assert request.url.path == "/v1/check_transaction_by_md5"
        assert request.headers["Authorization"] == "Bearer example"
        assert json.loads(request.content) == {"md5": "a" * 32}
        return httpx.Response(200, content=b'''{"responseCode":0,"responseMessage":"OK",
            "data":{"hash":"abc","fromAccountId":"a@bank","toAccountId":"b@bank",
            "amount":5.01,"currency":"USD"}}''')
    client = BakongClient("https://example.invalid", "example", httpx.MockTransport(respond))
    assert client.lookup("a" * 32).amount == Decimal("5.01")


@pytest.mark.parametrize(("status", "body", "expected"), [
    (200, {"responseCode": 1, "errorCode": 1, "responseMessage": "missing", "data": None}, None),
    (200, {"responseCode": 0, "data": {}}, "malformed_provider_response"),
    (401, {}, "provider_authentication"),
    (429, {}, "provider_rate_limit"),
])
def test_response(status, body, expected):
    transport = httpx.MockTransport(lambda _: httpx.Response(status, json=body, headers={"Retry-After": "9"}))
    client = BakongClient("https://example.invalid", "", transport)
    if expected is None:
        assert client.lookup("a" * 32) is None
    else:
        with pytest.raises(LookupError) as captured:
            client.lookup("a" * 32)
        assert captured.value.code == expected
        if status == 429:
            assert captured.value.retry_after == 9


@pytest.mark.parametrize(("error", "expected"), [
    (httpx.ConnectError, "provider_connection"), (httpx.ReadTimeout, "provider_timeout"),
])
def test_connection_retry(error, expected):
    calls = []
    def respond(request):
        calls.append(request)
        raise error("test", request=request)
    client = BakongClient("https://example.invalid", "", httpx.MockTransport(respond))
    with pytest.raises(LookupError) as captured:
        client.lookup("a" * 32)
    assert captured.value.code == expected
    assert len(calls) == 2


@pytest.mark.parametrize(("response_code", "error_code", "exists"), [(0, None, True), (1, 11, False)])
def test_check_account(response_code, error_code, exists):
    def respond(request):
        assert request.url.path == "/v1/check_bakong_account"
        assert request.headers["Authorization"] == "Bearer example"
        assert json.loads(request.content) == {"accountId": "coffee@demo"}
        return httpx.Response(200, json={
            "responseCode": response_code, "errorCode": error_code,
            "responseMessage": "Mock account response", "data": None,
        })
    client = BakongClient("https://example.invalid", "example", httpx.MockTransport(respond))
    assert client.check_account("coffee@demo") is exists


def test_invalid_md5_never_reaches_provider():
    def fail_if_called(request):
        pytest.fail("Invalid MD5 reached the provider")
    client = BakongClient("https://example.invalid", "example", httpx.MockTransport(fail_if_called))
    with pytest.raises(LookupError) as failure:
        client.lookup("invalid")
    assert failure.value.code == "invalid_payment_md5"


@pytest.mark.parametrize(("response_code", "error_code", "exists"), [(0, None, True), (1, 11, False)])
def test_account_check_accepts_omitted_null_data(response_code, error_code, exists):
    transport = httpx.MockTransport(lambda request: httpx.Response(200, json={
        "responseCode": response_code, "errorCode": error_code, "responseMessage": "Account lookup",
    }))
    client = BakongClient("https://example.invalid", "", transport)
    assert client.check_account("coffee@demo") is exists


def test_account_check_schema_diagnostic_redacts_response():
    transport = httpx.MockTransport(lambda request: httpx.Response(
        200, text="<html>private response</html>", headers={"Content-Type": "text/html"},
    ))
    client = BakongClient("https://example.invalid", "", transport)
    with pytest.raises(LookupError) as captured:
        client.check_account("coffee@demo")
    assert captured.value.code == "malformed_provider_response"
    assert captured.value.diagnostic == "body=json_invalid"


@pytest.mark.parametrize(("status", "body", "expected"), [
    (200, {"responseCode": 0, "errorCode": None, "responseMessage": "Account ID exists",
           "data": {"fullName": "PRIVATE PERSON"}}, True),
    (401, {"responseMessage": "Invalid token"}, "provider_authentication"),
    (401, {"responseMessage": "Token expired"}, "provider_authentication"),
    (403, {"responseMessage": "Forbidden"}, "provider_permission"),
    (200, {"responseCode": 9, "errorCode": 88, "responseMessage": "private details"},
     "provider_result_unconfirmed"),
    (200, {"responseCode": 0, "errorCode": 88, "responseMessage": "private details",
           "data": {"fullName": "PRIVATE PERSON"}}, "provider_result_unconfirmed"),
    (200, {"responseCode": 0, "responseMessage": "Account ID exists", "data": "PRIVATE PERSON"},
     "malformed_provider_response"),
])
def test_account_variants_and_safe_diagnostics(status, body, expected):
    transport = httpx.MockTransport(lambda _: httpx.Response(status, json=body))
    client = BakongClient("https://example.invalid", "fixture-token", transport)
    reports = []
    if isinstance(expected, bool):
        assert client.check_account("coffee@demo", report=reports.append) is expected
        assert "responseCode=0" in reports[0] and "data=non-null object" in reports[0]
    else:
        with pytest.raises(LookupError) as failure:
            client.check_account("coffee@demo", report=reports.append)
        assert failure.value.code == expected
    assert f"HTTP status={status}" in reports[0]
    assert all(secret not in reports[0] for secret in ("PRIVATE PERSON", "fixture-token", "private details"))


def test_invalid_account_id_never_reaches_provider():
    transport = httpx.MockTransport(lambda _: pytest.fail("Invalid account ID reached provider"))
    client = BakongClient("https://example.invalid", "", transport)
    with pytest.raises(LookupError) as failure:
        client.check_account("missing-suffix")
    assert failure.value.code == "invalid_account_id"


def test_account_timeout_is_unconfirmed(monkeypatch):
    monkeypatch.setattr("app.services.bakong_client.time.sleep", lambda _: None)
    def timeout(request):
        raise httpx.ReadTimeout("test", request=request)
    client = BakongClient("https://example.invalid", "", httpx.MockTransport(timeout))
    with pytest.raises(LookupError) as failure:
        client.check_account("coffee@demo")
    assert failure.value.code == "provider_timeout"


@pytest.mark.parametrize("data_fields", [{}, {"data": None}, {"data": {"accountStatus": "ACTIVATED"}}])
def test_successful_transaction_requires_transaction_data(data_fields):
    transport = httpx.MockTransport(lambda _: httpx.Response(200, json={
        "responseCode": 0, "responseMessage": "Success", **data_fields,
    }))
    client = BakongClient("https://example.invalid", "", transport)
    with pytest.raises(LookupError) as failure:
        client.lookup("a" * 32)
    assert failure.value.code in {"malformed_provider_response", "provider_result_unconfirmed"}
