# GM Coffee · Requirements Traceability (38)

**VERIFIED** = មាន documentation evidence សម្រាប់ទ្រឹស្តី ឬតេស្តដែលបានរត់សម្រាប់ scope ដែលបញ្ជាក់។ **IMPLEMENTED** = មាន source code និងត្រូវការ runtime verification។ **PARTIAL** = មានតែផ្នែកមួយ។ **BLOCKED** = provider, browser ឬ configuration រារាំងតេស្ត។ **FAILED** = តេស្តបានរត់និងបរាជ័យ។ Mock/ASGI tests ប្រើ provider fixtures និង SQLite។ Full results ក្នុង [Audit](final-integration-audit.md)។

| # | Requirement | Implementation / documentation | API | Page | Test or evidence | Demo / status and limitation |
|---:|---|---|---|---|---|---|
| 1 | What is a Payment Gateway? | [Fundamentals](01-payment-gateway-fundamentals.md) | — | — | Definition និងតួនាទីភាគី | ពន្យល់ coffee order · VERIFIED documentation |
| 2 | Payment Flow & Transaction Lifecycle | [Fundamentals](01-payment-gateway-fundamentals.md) | — | — | Card និង account-to-account lifecycle | ពន្យល់ authorization → settlement · VERIFIED documentation |
| 3 | Payment Gateway Architecture | [Architecture](architecture.md) | — | — | System components និង Mermaid | ចង្អុលផ្លូវ browser → DB → provider · VERIFIED documentation |
| 4 | Payment Methods | [Fundamentals](01-payment-gateway-fundamentals.md) | — | — | Comparison table | ប្រៀបធៀប card, QR, wallet និង transfer · VERIFIED documentation |
| 5 | Bakong Payment System Overview | [Bakong overview](02-bakong-overview.md) | — | — | NBC references, ecosystem | ពន្យល់ interoperability · VERIFIED documentation |
| 6 | KHQR Payment | [KHQR](03-khqr-payment.md), `khqr_service.py` | `GET /api/v1/payments/{id}/qr` | `/payment/[id]` | `test_khqr.py` | បង្ហាញ Individual Dynamic QR · VERIFIED local, banking app pending |
| 7 | Bakong API Integration | `app/services/bakong_client.py` | `GET /health/bakong` | Checkout | `test_bakong.py` | Account checker · VERIFIED mock, NBC connection BLOCKED |
| 8 | Generate KHQR | `khqr_service.py`, `payment_service.py` | `POST /api/v1/orders/{id}/payments/khqr` | `/payment/[id]` | `test_individual_usd_one_cent_payload`, `test_two_currency_attempts_have_distinct_identity` | USD 0.01/KHR 100, CRC16, MD5 · VERIFIED local |
| 9 | Payment Status Verification | `payment_service.py` | `POST /api/v1/payments/{id}/verify` | `/payment/[id]` | `test_checkout`, `test_expiration` | Verify pending, then mock paid · VERIFIED mock |
| 10 | Transaction Validation | `transaction_validation.py` | Same verify | Bakong receipt | `test_validation.py`, `test_cross_order_duplicate` | បង្ហាញ amount/currency/receiver/hash checks · VERIFIED mock |
| 11 | What is Stripe? | [Stripe guide](stripe-sandbox.md) | — | — | Official Payments reference | ពន្យល់ Stripe platform · VERIFIED documentation |
| 12 | Stripe Ecosystem & Architecture | [Architecture](architecture.md), [Stripe guide](stripe-sandbox.md) | — | — | ERD and sequence diagrams | បង្ហាញ Checkout និង Elements · VERIFIED documentation |
| 13 | Stripe Products & Services | [Stripe guide](stripe-sandbox.md) | — | — | Service explanations | បង្ហាញ Checkout, Elements, Customer, Refund · VERIFIED documentation |
| 14 | Payment Flow & Transaction Lifecycle | [Stripe guide](stripe-sandbox.md) | — | — | Intent states and flow | ពន្យល់ decline, capture, refund · VERIFIED documentation |
| 15 | Stripe Dashboard | [Demo](stripe-demo.md) | — | Stripe Dashboard | Guide | Sandbox, Workbench, Events · IMPLEMENTED guide, interactive verification pending |
| 16 | Sandbox vs. Live Mode | `stripe_client.py`, Stripe DB constraints | `GET /health/stripe` | Stripe checkout | `test_missing_and_live_key_rejected`, `test_provider_wrong_environment_and_decline_remain_unpaid` | បង្ហាញ test badge និង reject live key · VERIFIED local |
| 17 | Stripe Account & Sandbox Setup | [Demo](stripe-demo.md) | — | Stripe Dashboard | Configuration readiness check | ជ្រើស Sandbox · BLOCKED provider connectivity |
| 18 | API Keys & Environment Configuration | `.env.example`, `stripe_client.py` | `GET /health/stripe` | Stripe checkout | Key prefix regression | Verify settings names · VERIFIED local, signing secret missing |
| 19 | Stripe Python SDK | `requirements.txt`, `stripe_client.py` | `GET /health/stripe?probe=true` | — | SDK signature invoked in webhook tests | Run `scripts.check_stripe` · VERIFIED SDK local, account connection BLOCKED |
| 20 | Stripe CLI Setup | [Demo](stripe-demo.md) | `POST /webhooks/stripe` | — | Official install instructions | Run listener · BLOCKED CLI unavailable in workspace |
| 21 | Payment Intent API | `stripe_payments.py` service | `POST /api/v1/orders/{id}/payments/stripe` | `/stripe/[id]` | `test_signed_webhook_duplicate_stale_failure_and_live_rejection` | Start Elements · VERIFIED mock creation, actual Sandbox BLOCKED |
| 22 | Checkout Session API | `stripe_payments.py` service | Same start, `flow=checkout` | `/stripe/[id]` | `test_checkout_ownership_and_sandbox_only` | Follow Checkout URL · VERIFIED mock contract, redirect BLOCKED |
| 23 | Customer Management | Stripe router/service | `/api/v1/stripe/customer` | Stripe checkout | Customer reuse in `test_refunds_partial_full_and_idempotency` | Create/retrieve/update customer · PARTIAL, live and complete CRUD verification pending |
| 24 | Payment Methods | Stripe router, `stripe-checkout.tsx` | `/api/v1/stripe/customer/payment-methods` | `/stripe/[id]` | Source inspection | Check save consent, list/detach · IMPLEMENTED, Sandbox browser test pending |
| 25 | Create & Confirm Payments | Stripe service, `stripe-checkout.tsx` | Start and `/verify` | `/stripe/[id]` | Checkout and signed success fixtures | Confirm using Stripe.js · PARTIAL, browser confirmation pending |
| 26 | Successful & Failed Payment Simulation | [Sandbox demo](stripe-demo.md) | Stripe `/verify` | Hosted Checkout or Elements | Mock success/decline state tests | 4242, 0002, 9995 · PARTIAL, actual test-card runs BLOCKED |
| 27 | 3D Secure Authentication | `stripe-checkout.tsx` | Stripe `/verify` | Elements/hosted Checkout | `requires_action` local regression | Card 3155 · PARTIAL, provider challenge BLOCKED |
| 28 | Payment Status Verification | Stripe router/service | `POST /api/v1/orders/{id}/payments/stripe/verify` | Stripe receipt | `test_provider_mismatches`, `test_expired_checkout_event_does_not_fulfill` | Verify amount/state before PAID · VERIFIED mock |
| 29 | Webhook Fundamentals | [Stripe guide](stripe-sandbox.md) | — | — | Concepts and official reference | ពន្យល់ event, retry, idempotency · VERIFIED documentation |
| 30 | Webhook Events | `stripe_webhook.py` | `POST /webhooks/stripe` | — | Signed payment success/failure/cancel, Checkout completion/expiry, and refund create/update/charge fixtures | Workbench events · PARTIAL, full event delivery matrix pending |
| 31 | Webhook Endpoint Implementation | Stripe router, webhook service | `POST /webhooks/stripe` | — | `test_webhook_retries_when_authoritative_response_unavailable` | Inspect unique event record · VERIFIED local rollback/retry |
| 32 | Webhook Signature Verification | `stripe_webhook.py` | `POST /webhooks/stripe` | — | Signed fixture, invalid signature, live rejection | Reject incorrect signature · VERIFIED with Stripe SDK |
| 33 | Local Webhook Testing with Stripe CLI | [Demo](stripe-demo.md) | `POST /webhooks/stripe` | — | Script commands provided | Forward checkout event · BLOCKED CLI/signing secret |
| 34 | Transaction Management | Bakong summary and Stripe admin routes | `/api/v1/transactions`, `/api/v1/admin/stripe/payments` | `/admin`, `/admin/stripe` | Refund/revenue isolation, summary tests | បង្ហាញ gross/refunds/net និង USD/KHR · VERIFIED local, browser pending |
| 35 | Payment History | Bakong and Stripe history routers | `/api/v1/payments`, `/api/v1/stripe/payments` | `/history`, receipt | Owner-only receipt/history tests | ប្រៀបធៀប guest sessions · VERIFIED local |
| 36 | Full & Partial Refunds | `stripe_refunds.py`, `stripe-refund.tsx` | `/api/v1/admin/payments/{id}/refunds` | `/admin/stripe` | Full, partial, over-refund, idempotency fixtures | $0.25 and $1.00 · PARTIAL, provider refund and PostgreSQL concurrent race pending |
| 37 | Error Handling | Both provider clients, UI Notices | Health, verify, webhook | Checkout, payment | Timeout, unauthorized, malformed responses and webhook rollback | Simulate network vs decline · VERIFIED covered paths |
| 38 | Payment Security & Best Practices | `auth.py`, `main.py`, migrations, provider services | Private APIs | Admin/customer | Ownership, CORS origin, test-only keys, hash and event uniqueness | Demonstrate amount tamper rejection · PARTIAL, deployment, Git history and Python dependency audit pending |
