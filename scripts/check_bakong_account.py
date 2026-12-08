"""Check the configured receiving account using NBC's read-only lookup."""
from app.core.config import settings
from app.services.bakong_client import BakongClient, LookupError


def main():
    if settings.bakong_mode != "real":
        print("Set BAKONG_MODE=real to check an authorized NBC environment.")
        return 2
    errors = settings.real_configuration_errors()
    if errors:
        print("Missing or invalid settings: " + ", ".join(errors))
        return 2
    client = BakongClient(settings.bakong_api_base_url, settings.bakong_api_token.get_secret_value())
    try:
        exists = client.check_account(settings.bakong_account_id, report=print)
    except LookupError as error:
        print(f"NBC account lookup error: {error.code}")
        print("Account verification result: unconfirmed.")
        if error.diagnostic:
            print(f"Account response schema (HTTP 200): {error.diagnostic}")
        return 1
    print("NBC account exists." if exists else "NBC account not found.")
    return 0 if exists else 1


if __name__ == "__main__":
    raise SystemExit(main())
