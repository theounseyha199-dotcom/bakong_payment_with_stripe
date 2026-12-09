<p align="center"><img src="frontend/public/images/logo.png" alt="GM Coffee logo" width="180"></p>

# GM Coffee — Multi-Payment Gateway Integration System

![Next.js](https://img.shields.io/badge/Next.js-16-black)
![FastAPI](https://img.shields.io/badge/FastAPI-Python-009688)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1)
![Stripe](https://img.shields.io/badge/Stripe-Sandbox-635BFF)

GM Coffee is an educational coffee shop storefront and Admin dashboard. It demonstrates account-to-account payments with **Bakong KHQR** and card payments with **Stripe Sandbox**, from catalog pricing through verification and transaction history.

**Project status:** The application has automated local and mocked provider coverage. Current provider connectivity, live Bakong settlement, Stripe Sandbox browser/3D Secure, and forwarded webhook verification require the configured runtime environments. See the [verification report](docs/final-integration-audit.md).

## Features

| Storefront and operations | Payment integration |
|---|---|
| Catalog, product details, cart, checkout, payment history and printable receipts | Backend-priced USD and KHR orders, Bakong Individual Dynamic KHQR, and server-side MD5 lookup and transaction validation |
| Protected Admin dashboards and product management with validated image upload | Stripe-hosted Checkout or PaymentIntent with Stripe Payment Element and 3D Secure support |
| Separate Bakong real USD/KHR, mock, and Stripe Sandbox reporting | Session-owned Stripe customers and saved payment methods, signed webhooks, and full or partial Sandbox refunds |

Bakong real mode uses actual funds. Stripe is restricted to test keys and Sandbox objects. Its dedicated USD 1.00 test order is isolated from Bakong orders. The Bakong catalog provides USD 0.01 and KHR 100 demo products.

## Technology stack

| Technology | Role |
|---|---|
| Next.js, TypeScript | Customer storefront, server-side Admin access and API proxy |
| Tailwind CSS, shadcn/ui components | Responsive UI |
| Inter, Kantumruy Pro, Geist Mono | Local Latin, Khmer and technical typography |
| Python, FastAPI | API contracts, authorization and payment reconciliation |
| PostgreSQL, SQLAlchemy, Alembic | Durable storage, transaction boundaries and schema migrations |
| Docker Compose | Local PostgreSQL service |
| Bakong Open API, KHQR | Individual Dynamic KHQR and transaction lookup |
| Stripe Python SDK, Stripe.js and Elements | Server SDK and secure card collection |
| Stripe Checkout, webhooks and CLI | Hosted checkout, asynchronous events and local event forwarding |
| Pytest and Node test runner | Backend and frontend regression tests |

## System architecture

```mermaid
flowchart LR
    C[Customer browser] --> N[Next.js storefront]
    A[Admin browser] --> N
    N --> F[FastAPI]
    F --> D[(PostgreSQL)]
    F --> B[Bakong Open API]
    F --> S[Stripe Sandbox API]
    C --> QR[Supported banking app]
    QR --> B
    C --> S
    S -->|Signed webhook| F
```

The [architecture guide](docs/architecture.md) contains the [Bakong payment](docs/architecture.md#final-system-architecture), [Stripe Checkout](docs/architecture.md#stripe-checkout-session), [PaymentIntent](docs/architecture.md#stripe-paymentintent-and-elements), [webhook](docs/architecture.md#signed-webhooks), and [refund](docs/architecture.md#stripe-refund) sequence diagrams. See also the [Bakong database design](docs/09-database-design.md) and [Stripe data model](docs/stripe-sandbox.md#architecture-និង-lifecycle).

## Project structure

```text
app/
  core/           Configuration, authentication and database setup
  models/         SQLAlchemy models
  repositories/   Data access
  routers/        FastAPI endpoints
  schemas/        Request and response contracts
  services/       Orders, payments, providers and uploads
  static/         Legacy demo assets
  templates/      Legacy demo pages
alembic/versions/ Schema migrations
frontend/
  app/            Customer and Admin routes
  components/     Checkout, product, receipt and Admin UI
  lib/            API clients and UI utilities
  public/         Logo, coffee images and font licenses
  tests/          Frontend tests
tests/            Backend and legacy frontend tests
scripts/          Safe provider connection checks
docs/             Design, verification and Khmer presentation material
.github/workflows/ci.yml
docker-compose.yml
requirements.txt
```

## Installation

Install `uv`, Node.js 24+, npm, Docker, and Docker Compose. On Arch Linux, an example package setup is:

```bash
sudo pacman -S --needed uv nodejs npm docker docker-compose
sudo systemctl enable --now docker
```

Use a shell that already has access to Docker. From the project root:

```bash
uv venv --python 3.12
source .venv/bin/activate
uv pip install -r requirements.txt
test -f .env || cp .env.example .env
test -f frontend/.env.local || cp frontend/.env.local.example frontend/.env.local
```

- Configure `DATABASE_URL` for the database you intend to use. For a new Compose volume, set your local `POSTGRES_PASSWORD` and keep it consistent with `DATABASE_URL`. For an existing volume, use its existing database credentials.
- Bakong defaults to `BAKONG_MODE=mock`. Configure the official NBC API URL, token and authorized receiver privately before using real mode.
- For Stripe Sandbox, configure the Backend test secret, test publishable key and optional webhook signing secret. In the frontend, configure only the publishable test key as `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`.
- For Admin access, configure the same Backend Bearer token in both local environment files, plus a unique dashboard password and a session secret of at least 32 characters. Refer to the committed [Backend](.env.example) and [frontend](frontend/.env.local.example) templates.

## Run the application

**Backend**, from the project root:

```bash
source .venv/bin/activate
uv pip install -r requirements.txt
docker compose up -d --wait postgres
alembic upgrade head
python -m scripts.check_stripe
uvicorn app.main:app --host 127.0.0.1 --port 8001
```

The Stripe check is optional for a Bakong-only demonstration. Run `python -m scripts.check_bakong_account` for the read-only NBC account check after configuring real mode.

**Frontend**, in a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

**Webhook listener**, after [installing the Stripe CLI](docs/stripe-demo.md#stripe-cli-សម្រាប់-arch-linux-x86_64) and selecting the relevant Sandbox:

```bash
stripe listen --forward-to http://127.0.0.1:8001/webhooks/stripe
```

Copy the listener signing secret privately into the Backend `.env`, then restart FastAPI.

| Application | Local URL |
|---|---|
| Customer Store | [127.0.0.1:3000](http://127.0.0.1:3000) |
| Admin Dashboard | [127.0.0.1:3000/admin](http://127.0.0.1:3000/admin) |
| Stripe Admin | [127.0.0.1:3000/admin/stripe](http://127.0.0.1:3000/admin/stripe) |
| Swagger UI | [127.0.0.1:8001/docs](http://127.0.0.1:8001/docs) |

## API reference

The following application routes use `/api/v1`, except for Health and Webhooks.

| Group | Routes |
|---|---|
| Products | `GET /products`, `GET /products/{id}` |
| Orders | `POST /orders`, `GET /orders/{id}` |
| Bakong payments | `GET /orders/{id}/payment`, `POST /orders/{id}/payments/khqr`, `GET /payments`, `GET /payments/{id}`, `GET /payments/{id}/qr`, `POST /payments/{id}/verify`, `GET /payments/receipts/{reference}` |
| Stripe payments | `GET /stripe/payments`, `GET/POST /orders/{order_id}/payments/stripe`, `POST /orders/{order_id}/payments/stripe/verify`, `POST /orders/{order_id}/payments/stripe/cancel` |
| Customers | `GET/POST/PATCH /stripe/customer` |
| Payment methods | `GET /stripe/customer/payment-methods`, `DELETE /stripe/customer/payment-methods/{method_id}` |
| Webhooks | `POST /webhooks/stripe` |
| Refunds | `GET/POST /admin/payments/{payment_id}/refunds` |
| Admin management | `GET/POST /admin/products`, `PATCH/DELETE /admin/products/{id}`, `POST/DELETE /admin/products/{id}/image`, `GET /transactions`, `GET /transactions/summary`, `GET /admin/stripe/payments` |
| Health | `GET /health`, `GET /health/bakong`, `GET /health/stripe` |

## Payment testing

Use [official Stripe test numbers](https://docs.stripe.com/testing?testing-method=card-numbers) only inside Stripe Checkout or Payment Element. Stripe Sandbox does not charge real money.

| Scenario | Official test card or action |
|---|---|
| Success | `4242 4242 4242 4242` |
| Generic decline | `4000 0000 0000 0002` |
| Insufficient funds | `4000 0000 0000 9995` |
| 3D Secure | `4000 0025 0000 3155` |
| Full refund | Refund USD 1.00 on an eligible captured test payment |
| Partial refund | Refund USD 0.25 on a separate USD 1.00 test payment; confirm USD 0.75 remains |

See the [Stripe Sandbox demo](docs/stripe-demo.md) and [Bakong demo](docs/final-demo-guide.md). For Bakong real mode, review the recipient, currency and amount in a supported banking app before manually confirming.

```bash
BAKONG_MODE=mock python -m pytest -q
python -m compileall -q app scripts tests alembic
alembic upgrade head --sql > /tmp/gm-coffee-migrations.sql
cd frontend
npm test
node --test ../tests/test_currency_menu.mjs
npm run typecheck
npm install --no-save --package-lock=false eslint@9.39.1 eslint-config-next@16.3.5
npx --no-install eslint app components lib
npm run build
```

## Security

- Store credentials in ignored environment files. Browser code receives Stripe's publishable test key only.
- Guest payment access is scoped to the owner session. Admin actions require server-side authorization.
- The Backend controls prices and verifies the provider result, amount, currency, and payment association before marking an order paid.
- Stripe webhooks validate the raw signed body, deduplicate events and reconcile current provider state. Unique constraints and idempotency controls protect against repeated processing.
- Image uploads require Admin authorization and enforce content, size and dimension restrictions. Stripe Sandbox, real Bakong and mock amounts are reported separately.
- Use HTTPS and secure cookies for any non-local deployment. See the [integration and security audit](docs/final-integration-audit.md) for evidence and limitations.

## Course requirements and presentation

The [38-requirement traceability matrix](docs/final-verification-matrix.md) maps the payment gateway fundamentals, Bakong integration, and Stripe learning outcomes to implementation, documentation and verification evidence. The [Khmer presentation](docs/final-presentation.md) and [Stripe Khmer voice-over](docs/stripe-demo.md) remain available.

## Author

**Theoun Seyha** — Full-stack Development. [GitHub profile](https://github.com/theounseyha199-dotcom).

## AWS deployment preparation

See the [AWS deployment runbook](docs/aws-deployment.md) for the single-instance Docker Compose plan, HTTPS, backup, rollback, and verification. The [Singapore cost proposal](docs/aws-cost-management.md) documents cost assumptions and the approval gate.
