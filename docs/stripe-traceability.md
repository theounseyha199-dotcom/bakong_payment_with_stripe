# Stripe · Requirements Traceability

**ស្ថានភាព** · Implementation និង Mock tests ដំណើរការក្នុង local workspace។ Dashboard, Stripe.js browser challenge, Webhook forwarding និង account-level Sandbox verification ត្រូវអនុវត្តតាម [Demo guide](stripe-demo.md)។

| # | Course requirement | ការពន្យល់ និង Implementation/Demo | Official reference |
|---|---|---|---|
| 1 | What is Stripe? | Payment platform សម្រាប់ទទួល card payments និងគ្រប់គ្រង Transactions។ មើល Architecture ក្នុង Stripe Sandbox guide។ | [Payments](https://docs.stripe.com/payments) |
| 2 | Stripe Ecosystem & Architecture | Browser, FastAPI, Stripe, PostgreSQL និង Webhook រួមគ្នាផ្ទៀងផ្ទាត់ការទូទាត់។ មើល Sequence Diagram។ | [Integrate payments](https://docs.stripe.com/payments/online-payments) |
| 3 | Stripe Products & Services | GM Coffee បង្ហាញ Checkout, Elements, Payments, Customers និង Refunds។ | [Stripe docs](https://docs.stripe.com/) |
| 4 | Payment Flow & Transaction Lifecycle | Create, authenticate, capture, verify និង refund។ មើល `reconcile_payment`។ | [Intent lifecycle](https://docs.stripe.com/payments/paymentintents/lifecycle) |
| 5 | Stripe Dashboard | បើក Payments, Customers, Workbench និង Events ក្នុង Demo។ | [Dashboard](https://dashboard.stripe.com/) |
| 6 | Sandbox vs. Live Mode | Stripe test keys និង `livemode=false` ក្នុង `stripe_client.py`។ | [Sandboxes](https://docs.stripe.com/sandboxes) |
| 7 | Stripe Account & Sandbox Setup | ជ្រើស Sandbox ដែលមានស្រាប់ ក្នុង account picker។ | [Testing](https://docs.stripe.com/testing) |
| 8 | API Keys & Environment Configuration | `.env.example`, `stripe_configuration`, `GET /health/stripe`។ | [API keys](https://docs.stripe.com/keys) |
| 9 | Stripe Python SDK | `requirements.txt`, `StripeClient`, connection check និង typed Checkout params។ | [stripe-python](https://github.com/stripe/stripe-python) |
| 10 | Stripe CLI Setup | Linux binary និង `stripe listen` ក្នុង Demo guide។ | [CLI](https://docs.stripe.com/cli/install) |
| 11 | Payment Intent API | `start_payment` flow elements បង្កើត Intent ពីចំនួន cents របស់ Backend។ | [PaymentIntent API](https://docs.stripe.com/api/payment_intents) |
| 12 | Checkout Session API | Flow checkout ប្រើ hosted page និង Session ដែលមាន metadata។ | [Checkout API](https://docs.stripe.com/api/checkout/sessions/create) |
| 13 | Customer Management | `/stripe/customer` បង្កើត និងរក្សា Customer តាម session digest។ | [Customers](https://docs.stripe.com/api/customers) |
| 14 | Payment Methods | List និង detach owner-only test card, save consent នៅ Elements។ | [Payment Methods](https://docs.stripe.com/api/payment_methods) |
| 15 | Create & Confirm Payments | `stripe-checkout.tsx` ប្រើ Stripe.js `confirmPayment` ឬ redirect ទៅ Checkout។ | [Confirm payment](https://docs.stripe.com/js/payment_intents/confirm_payment) |
| 16 | Successful & Failed Payment Simulation | Demo cards សម្រាប់ success, decline និង insufficient funds។ | [Testing](https://docs.stripe.com/testing?testing-method=card-numbers) |
| 17 | 3D Secure Authentication | Test card 3155 បើក challenge តាម Stripe.js/Checkout។ | [3D Secure](https://docs.stripe.com/payments/3d-secure) |
| 18 | Payment Status Verification | `POST .../verify` ទាញ authoritative state និងបញ្ជាក់ Charge។ | [Verify status](https://docs.stripe.com/payments/payment-intents/verifying-status) |
| 19 | Webhook Fundamentals | Server-to-server delivery និង retry មានការពន្យល់ក្នុង Architecture guide។ | [Webhooks](https://docs.stripe.com/webhooks) |
| 20 | Webhook Events | `PAYMENT_EVENTS`, `REFUND_EVENTS`, event dedupe និង out-of-order reconciliation។ | [Event types](https://docs.stripe.com/api/events/types) |
| 21 | Webhook Endpoint Implementation | `POST /webhooks/stripe` រក្សាទុក Event ID និង transaction update។ | [Webhooks](https://docs.stripe.com/webhooks) |
| 22 | Webhook Signature Verification | SDK `Webhook.construct_event` លើ raw body និង signing secret។ | [Signatures](https://docs.stripe.com/webhooks/signature) |
| 23 | Local Webhook Testing with Stripe CLI | `stripe listen` និងសាកល្បង checkout ដែលទាក់ទងនឹង order ពិតក្នុង Sandbox។ | [CLI forwarding](https://docs.stripe.com/stripe-cli/use-cli) |
| 24 | Transaction Management | Protected Stripe Admin Dashboard, provider IDs និង environment volumes។ | [Payments Dashboard](https://dashboard.stripe.com/payments) |
| 25 | Payment History | `GET /api/v1/stripe/payments` និង receipt សម្រាប់ម្ចាស់ guest session។ | [Retrieve intent](https://docs.stripe.com/api/payment_intents/retrieve) |
| 26 | Full & Partial Refunds | `issue_refund` lock និង cap ដោយ cents, Admin Refund UI។ | [Refund API](https://docs.stripe.com/api/refunds/create) |
| 27 | Error Handling | Safe errors សម្រាប់ API failure, card decline, rate limit និង validation mismatch។ | [Error handling](https://docs.stripe.com/error-handling) |
| 28 | Payment Security & Best Practices | Signed webhooks, no-store, session ownership, admin token, idempotency និង test-only keys។ | [Key best practices](https://docs.stripe.com/keys-best-practices) |

## Bakong regression checklist

1. Payment Gateway definition · [Fundamentals](01-payment-gateway-fundamentals.md)
2. Payment Flow & Transaction Lifecycle · [Fundamentals](01-payment-gateway-fundamentals.md)
3. Payment Gateway Architecture · [System design](08-system-architecture.md)
4. Payment Methods · [Fundamentals](01-payment-gateway-fundamentals.md)
5. Bakong Payment System Overview · [Bakong overview](02-bakong-overview.md)
6. KHQR Payment · [KHQR](03-khqr-payment.md)
7. Bakong API Integration · [API integration](04-bakong-api-integration.md)
8. Generate KHQR · [Generation](05-generate-khqr.md)
9. Payment Status Verification · [Verification](06-payment-status-verification.md)
10. Transaction Validation · [Validation](07-transaction-validation.md)

Mock regressions រួមមាន USD/KHR orders, CRC16/MD5, verification និង duplicate protection។ Migration ផ្ទៀងផ្ទាត់តម្លៃ KHQR USD 0.01 និង KHR 100 នៅ PostgreSQL សាកល្បង។ ការរត់នេះគ្មានការទូទាត់ Bakong ពិត។
