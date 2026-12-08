"""Read-only Stripe Sandbox connectivity check. Credentials stay in the environment."""
from fastapi import HTTPException
from app.services.stripe_client import connection_check, stripe_configuration

if __name__ == "__main__":
    missing, invalid = stripe_configuration()
    print("Missing settings:", ", ".join(missing) or "none")
    print("Invalid settings:", ", ".join(invalid) or "none")
    try:
        print(connection_check())
    except HTTPException as error:
        print(f"Stripe connection unconfirmed: {error.detail}")
        raise SystemExit(1) from None
