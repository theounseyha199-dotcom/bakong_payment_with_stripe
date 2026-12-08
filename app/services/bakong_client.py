import json
import logging
import re
import time
from decimal import Decimal
from typing import Annotated

import httpx
from pydantic import BaseModel, Field, ValidationError

from app.services.khqr_service import valid_account_id

logger = logging.getLogger(__name__)


class LookupError(Exception):
    def __init__(self, code, status=502, retry_after=None, diagnostic=None):
        self.code = code
        self.status = status
        self.retry_after = retry_after
        self.diagnostic = diagnostic


class ProviderTransaction(BaseModel):
    hash: Annotated[str, Field(min_length=1, max_length=255)]
    fromAccountId: Annotated[str, Field(min_length=1, max_length=255)]
    toAccountId: Annotated[str, Field(min_length=1, max_length=255)]
    currency: Annotated[str, Field(min_length=1, max_length=20)]
    amount: Annotated[Decimal, Field(gt=0, max_digits=18, decimal_places=8)]
    description: str | None = None


class ResponseEnvelope(BaseModel):
    responseCode: Annotated[int, Field(strict=True)]
    errorCode: Annotated[int, Field(strict=True)] | None = None
    responseMessage: str


class AccountEnvelope(ResponseEnvelope):
    # Account lookup can carry metadata. Only the envelope decides existence.
    # Payment lookup below still requires a validated ProviderTransaction.
    data: Annotated[dict, Field(repr=False)] | None = None


class Envelope(ResponseEnvelope):
    data: ProviderTransaction | None


def account_diagnostic(response: httpx.Response) -> str:
    try:
        body = response.json()
    except ValueError:
        body = None
    if not isinstance(body, dict):
        return f"HTTP status={response.status_code}; account response is not a JSON object"

    response_code = body.get("responseCode")
    error_code = body.get("errorCode")
    message = body.get("responseMessage")
    safe_messages = ("Account ID exists", "Account ID not found", "Invalid token", "Token expired",
                     "Unauthorized", "Forbidden", "Account ID is invalid")
    if not isinstance(message, str) or message not in safe_messages:
        message = "[redacted]" if "responseMessage" in body else "[missing]"
    if "data" not in body:
        data_state = "missing"
    elif body["data"] is None:
        data_state = "null"
    else:
        data_state = "non-null object" if isinstance(body["data"], dict) else "non-null unexpected type"
    return (
        f"HTTP status={response.status_code}; "
        f"responseCode={response_code if type(response_code) is int else '[unavailable]'}; "
        f"errorCode={error_code if error_code is None or type(error_code) is int else '[invalid type]'}; "
        f"responseMessage={message}; data={data_state}"
    )


class BakongClient:
    def __init__(self, base_url, token, transport=None):
        self.base_url = base_url.rstrip("/")
        self.token = token
        self.transport = transport

    def lookup(self, md5):
        if not isinstance(md5, str) or not re.fullmatch(r"[0-9a-fA-F]{32}", md5):
            raise LookupError("invalid_payment_md5", 500)
        return self.parse(self._post("/v1/check_transaction_by_md5", {"md5": md5}))

    def check_account(self, account_id, *, report=None):
        if not valid_account_id(account_id):
            raise LookupError("invalid_account_id", 400)
        content = self._post("/v1/check_bakong_account", {"accountId": account_id},
                             report=(lambda response: report(account_diagnostic(response)) if report else None))
        try:
            envelope = AccountEnvelope.model_validate_json(content)
        except ValidationError as error:
            fields = set(AccountEnvelope.model_fields)
            issues = []
            for issue in error.errors(include_input=False, include_context=False, include_url=False):
                location = issue["loc"]
                field = location[0] if location and location[0] in fields else "body"
                issues.append(f"{field}={issue['type']}")
            raise LookupError("malformed_provider_response", diagnostic=", ".join(issues)) from None
        if envelope.responseCode == 0 and envelope.errorCode is None:
            return True
        if envelope.responseCode == 1 and envelope.errorCode == 11:
            return False
        raise LookupError("provider_result_unconfirmed")

    def _post(self, path, body, *, report=None):
        with httpx.Client(timeout=httpx.Timeout(4, connect=2), transport=self.transport,
                          trust_env=False, follow_redirects=False) as client:
            for attempt in range(2):
                try:
                    response = client.post(
                        self.base_url + path,
                        json=body,
                        headers={"Authorization": f"Bearer {self.token}"},
                    )
                except httpx.TransportError as error:
                    failure = (LookupError("provider_timeout", 504)
                               if isinstance(error, httpx.TimeoutException)
                               else LookupError("provider_connection", 503))
                else:
                    logger.info("Bakong lookup", extra={"provider_status": response.status_code})
                    if report is not None and (response.status_code < 500 or attempt == 1):
                        report(response)
                    if response.status_code == 403 and path == "/v1/check_bakong_account":
                        raise LookupError("provider_permission", 502)
                    if response.status_code in (401, 403):
                        raise LookupError("provider_authentication", 502)
                    if response.status_code == 429:
                        retry = response.headers.get("Retry-After", "")
                        seconds = int(retry) if retry.isascii() and retry.isdigit() and len(retry) <= 8 else 60
                        raise LookupError("provider_rate_limit", 429, max(seconds, 1))
                    if response.status_code < 500:
                        if response.status_code != 200:
                            raise LookupError("provider_http_error")
                        return response.content
                    failure = LookupError("provider_unavailable", 503)
                if attempt == 0:
                    time.sleep(0.3)
            raise failure

    @staticmethod
    def parse(content):
        try:
            envelope = Envelope.model_validate(json.loads(content, parse_float=Decimal))
        except (ValueError, ValidationError) as error:
            raise LookupError("malformed_provider_response") from error
        if envelope.responseCode == 0 and envelope.data is not None and envelope.errorCode is None:
            return envelope.data
        if envelope.responseCode == 1 and envelope.errorCode == 1 and envelope.data is None:
            return None
        raise LookupError("provider_result_unconfirmed")
