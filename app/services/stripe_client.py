import logging
from urllib.parse import urlsplit

from fastapi import HTTPException

from app.core.config import settings

logger = logging.getLogger(__name__)


def stripe_configuration():
    missing = [name for name in ("stripe_secret_key", "stripe_publishable_key", "stripe_webhook_secret")
               if not getattr(settings, name).get_secret_value()]
    secret = settings.stripe_secret_key.get_secret_value()
    publishable = settings.stripe_publishable_key.get_secret_value()
    invalid = []
    if settings.stripe_mode != "sandbox":
        invalid.append("STRIPE_MODE")
    if secret and (not secret.startswith(("sk_test_", "rk_test_")) or not secret.isascii() or any(c.isspace() for c in secret)):
        invalid.append("STRIPE_SECRET_KEY")
    if publishable and not publishable.startswith("pk_test_"):
        invalid.append("STRIPE_PUBLISHABLE_KEY")
    webhook = settings.stripe_webhook_secret.get_secret_value()
    if webhook and not webhook.startswith("whsec_"):
        invalid.append("STRIPE_WEBHOOK_SECRET")
    return [name.upper() for name in missing], invalid


def stripe_origin():
    raw = settings.stripe_app_origin.rstrip("/")
    try:
        url = urlsplit(raw)
        if (url.hostname and not any(c.isspace() for c in raw)
                and not (url.username or url.password or url.path or url.query or url.fragment)
                and (url.scheme == "https" or (url.scheme == "http" and url.hostname in ("127.0.0.1", "localhost")))):
            return raw
    except ValueError:
        pass
    raise HTTPException(503, "stripe_invalid_app_origin")


def sdk():
    try:
        import stripe
    except ImportError as error:
        raise HTTPException(503, "stripe_sdk_unavailable") from error
    return stripe


def stripe_api():
    missing, invalid = stripe_configuration()
    if invalid or "STRIPE_SECRET_KEY" in missing:
        raise HTTPException(503, "stripe_sandbox_configuration_required")
    stripe = sdk()
    return stripe.StripeClient(
        settings.stripe_secret_key.get_secret_value(),
        max_network_retries=1,
        http_client=stripe.HTTPXClient(timeout=8, allow_sync_methods=True),
    ).v1


def provider_call(method, *args):
    stripe = sdk()
    try:
        result = method(*args)
        return result.to_dict() if isinstance(result, stripe.StripeObject) else result
    except stripe.StripeError as error:
        logger.warning("Stripe Sandbox API error: %s", type(error).__name__)
        if isinstance(error, (stripe.AuthenticationError, stripe.PermissionError)):
            raise HTTPException(503, "stripe_authentication_unavailable") from None
        if isinstance(error, stripe.RateLimitError):
            raise HTTPException(429, "stripe_rate_limited", headers={"Retry-After": "5"}) from None
        if isinstance(error, (stripe.APIConnectionError, stripe.APIError, stripe.IdempotencyError)):
            raise HTTPException(503, "stripe_temporarily_unavailable") from None
        if isinstance(error, stripe.CardError):
            raise HTTPException(402, "stripe_card_declined") from None
        raise HTTPException(422, "stripe_request_rejected") from None


def sandbox_object(obj, prefix):
    identifier = obj.get("id")
    if obj.get("livemode") is not False or not isinstance(identifier, str) or not identifier.startswith(prefix):
        raise HTTPException(502, "stripe_unverified_environment")
    return identifier


def connection_check():
    api = stripe_api()
    result = provider_call(api.payment_intents.list, {"limit": 1})
    for intent in result.get("data", []):
        sandbox_object(intent, "pi_")
    return {"connection_verified": True, "sdk_version": sdk().VERSION,
            "sdk_api_version": sdk().api_version}
