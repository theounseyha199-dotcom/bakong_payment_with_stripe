"""Create a deployment environment on the host without printing credentials."""
import argparse
import os
from pathlib import Path
import re
from secrets import token_urlsafe

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("hostname")
parser.add_argument("acme_email")
parser.add_argument("--output", type=Path, default=Path(".env.production"))
args = parser.parse_args()
label = r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?"
if not re.fullmatch(rf"(?:{label}\.)+[a-z]{{2,63}}", args.hostname) or len(args.hostname) > 253:
    parser.error("Use a public DNS hostname without a scheme, path or port.")
if not re.fullmatch(r"[A-Za-z0-9.!_+%-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,63}", args.acme_email):
    parser.error("Use a valid ACME contact email.")
password = token_urlsafe(32)
values = {
    "APP_HOST": args.hostname,
    "ACME_EMAIL": args.acme_email,
    "POSTGRES_PASSWORD": password,
    "DATABASE_URL": f"postgresql+psycopg://coffee:{password}@postgres:5432/coffee_demo",
    "ADMIN_TOKEN": token_urlsafe(32),
    "ADMIN_DASHBOARD_PASSWORD": token_urlsafe(32),
    "ADMIN_SESSION_SECRET": token_urlsafe(48),
    "MOCK_SCENARIO": "pending",
    "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY": "",
    "STRIPE_SECRET_KEY": "",
    "STRIPE_WEBHOOK_SECRET": "",
}
with os.fdopen(os.open(args.output, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as out:
    out.writelines(f"{name}={value}\n" for name, value in values.items())
print("Deployment environment created with owner-only permissions.")
