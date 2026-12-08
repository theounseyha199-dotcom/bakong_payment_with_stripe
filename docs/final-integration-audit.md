# GM Coffee · Final Integration and Security Audit

## Scope និងលទ្ធផល

Audit បានពិនិត្យ FastAPI, Next.js, PostgreSQL, Alembic, payment services, customer/admin authorization, guest session, product images និង configuration។ [Requirements Matrix ទាំង 38](final-verification-matrix.md) មាន evidence និង limitation សម្រាប់មុខវិជ្ជានីមួយៗ។ [Architecture និង ERD](architecture.md), [Stripe API](stripe-sandbox.md) និង [Bakong walkthrough](final-demo-guide.md) ផ្ដល់ reference និង sequence diagrams។

| Check | Status | Evidence |
|---|---|---|
| Backend unit និង ASGI integration | VERIFIED | 85 passed, 0 failed, 0 skipped។ Baseline 79 passed។ SQLite databases ដាច់ដោយឡែក និង provider mocks។ |
| Frontend និង legacy | VERIFIED | Next.js unit 12 passed, legacy 1 passed, 0 failed, 0 skipped។ TypeScript, ESLint និង production build passed។ |
| Frontend dependency audit | VERIFIED | `npm audit` រាយការណ៍ 0 vulnerabilities នៅពេល audit។ |
| Alembic migration with historical rows | VERIFIED | PostgreSQL single-user test រត់ 0001–0005, បញ្ចូល mock historical USD 0.10 order/payment/transaction រួចរត់ 0006។ Preserved amount, provider, QR payload និង MD5។ តម្លៃ catalog USD 0.01, KHR 100 និង Stripe USD 1.00 ត្រឹមត្រូវ។ PostgreSQL បានបដិសេធ Stripe Live row, duplicate attempt និង duplicate Event ID ក្នុង fixture test។ |
| Actual `coffee_real`, history and concurrent refund locking | BLOCKED | Database driver OperationalError, Docker socket permission denied និង disposable PostgreSQL listener EPERM។ |
| NBC account connection | BLOCKED | `scripts.check_bakong_account` បានរត់ និងត្រឡប់ `provider_connection` / unconfirmed។ |
| Stripe account connection and API compatibility | BLOCKED | `scripts.check_stripe` បានរត់ និងត្រឡប់ `stripe_temporarily_unavailable`។ SDK contract និង mocked Checkout parameters ត្រូវគ្នា។ គ្មាន provider response ដើម្បីបញ្ជាក់ account compatibility។ |
| Actual Sandbox cards, 3DS, refunds និង CLI webhook | BLOCKED | Provider connection error, Stripe CLI unavailable, `STRIPE_WEBHOOK_SECRET` missing។ Fixture events និង refunds ត្រូវបាន verify ដាច់ដោយឡែក។ |
| Browser responsive and screenshots | BLOCKED | Loopback request មិនអាចភ្ជាប់ និង listener test EPERM។ Screen sizes 360/390/768/1024/1440 ពុំទាន់មាន browser evidence។ |
| Product management and upload | VERIFIED local | CRUD, active visibility, upload, replacement, delete, format/size/traversal, historical prices។ Browser image display និង persistent production volume នៅរង់ចាំ។ |
| Full UI surface | PARTIAL | បានបន្ថែម Product Details ទៅ Catalog។ Unified Admin Customer/Orders pages មិនមាន។ Existing guest Customer API និង provider-specific Admin views នៅប្រើ។ |
| Secret tracking and Python audit | PARTIAL | Ignore rules បាន review។ Git metadata មិនអាចប្រើ ដូច្នេះ Git history/tracked files មិនទាន់បញ្ជាក់។ Python dependency advisory scan បរាជ័យពេលទាញ dependency ដោយ DNS error។ |

## Security findings និង fixes

- Customer writes ជាមួយ browser Origin ដែលមិនទទួលស្គាល់ឥឡូវត្រូវបានបដិសេធដោយ FastAPI។ API cookies មាន `SameSite=Strict` និង `HttpOnly`។ Admin actions នៅក្រោម Next.js authentication និង backend Bearer authorization។ Deployment ត្រូវបើក `SECURE_COOKIES=true`, `ADMIN_SECURE_COOKIE=true` និង HTTPS។ Origin list ត្រូវកំណត់ឱ្យត្រូវនឹង public frontend។
- Stripe route កំណត់ referrer policy សម្រាប់ return page។ Stripe signature និង event shape ត្រូវបានពិនិត្យ មុន reconcile។ Signed event ដែលមាន malformed object ត្រឡប់ HTTP 400។ Retry rollback និង replay tests បានរត់។ Provider status និង refund totals ធ្វើឱ្យ customer ឃើញ processing, authentication-required, expiration និង confirmed partial/full refund។
- Admin Stripe report បង្ហាញ gross, confirmed refunds និង net ដាច់ពី Bakong real USD/KHR និង Bakong mock។ Refund reconciliation រក្សា original `PAID` payment ហើយបង្ហាញ refund ដាច់ដោយឡែក។ Admin Stripe listing ដក field `client_secret` និង hosted URL។
- Browser asset scan ពិនិត្យ configured secret values លើ 35 JS assets។ មាន substring match សម្រាប់ `ADMIN_DASHBOARD_PASSWORD` ពី `frontend/.env.local` ក្នុង polyfill ដែល SHA-256 ត្រូវគ្នាពេញលេញនឹង prepackaged Next.js file។ នេះជាការផ្គូផ្គងនឹង third-party source ដែលមានស្រាប់។ គួរប្តូរ Admin password ទៅ random unique value និងពិនិត្យ Git history លើ local machine។ Credentials នៅដដែល។
- Product uploads ទទួល image formats ដែលបានអនុញ្ញាត បម្លែង WebP, គ្រប់គ្រង size/pixels, random file key និង administrator mutations។ Public image route ប្រើ generated key។ Payment lookup និង PostgreSQL queries ប្រើ parameter binding។ React បង្ហាញ provider errors ដែលបានកាត់បន្ថយ និងគ្មាន card inputs ផ្ទាល់។

## Runtime verification នៅសល់

```bash
cd bakong-payment-demo
source .venv/bin/activate
uv pip install -r requirements.txt
docker compose up -d --wait postgres
alembic current
alembic upgrade head
python -m scripts.check_bakong_account
python -m scripts.check_stripe
uvicorn app.main:app --host 127.0.0.1 --port 8001
```

ក្នុង terminal ទីពីរ រត់ `cd frontend && npm ci && npm run dev` ពី project root។ បើក [GM Coffee](http://127.0.0.1:3000) និង [Swagger](http://127.0.0.1:8001/docs)។ ពិនិត្យ Git tracking ដោយ `git ls-files -- .env frontend/.env.local` និង dependencies ដោយ `cd frontend && npm audit` ឬ `uvx pip-audit -r requirements.txt` ពី project root។

Stripe CLI និងការដាក់ signing secret មាននៅ [Stripe demo](stripe-demo.md)។ ប្រើ `stripe listen --forward-to http://127.0.0.1:8001/webhooks/stripe`។ Test card references [Stripe official testing](https://docs.stripe.com/testing?testing-method=card-numbers) និង [event types](https://docs.stripe.com/api/events/types)។ បំពេញតារាងដោយប្រើ order reference ពី Checkout ដែលបង្កើតដោយ GM Coffee។

| Scenario | Order ref | Local / provider state | Webhook | DB / transaction validation |
|---|---|---|---|---|
| Hosted or Elements success, 4242 | Pending manual | Pending manual | Pending manual | Pending manual |
| Decline, 0002 | Pending manual | Pending manual | Pending manual | Pending manual |
| Insufficient funds, 9995 | Pending manual | Pending manual | Pending manual | Pending manual |
| 3DS, 3155 | Pending manual | Pending manual | Pending manual | Pending manual |
| Partial refund USD 0.25 on new paid USD 1.00 | Pending manual | Pending manual | Pending manual | Expected USD 0.75 remaining |
| Full refund USD 1.00 on another payment | Pending manual | Pending manual | Pending manual | Expected USD 0.00 remaining |

សម្រាប់ Bakong ប្រើ [NBC Open API documentation](https://bakong.nbc.gov.kh/download/KHQR/integration/Bakong%20Open%20API%20Document.pdf) និង [manual demo](final-demo-guide.md)។ បើធ្វើការទូទាត់ពិត សូមអ្នកពិនិត្យ receiver, currency និង amount ក្នុង banking app មុនចុចបញ្ជាក់។ Audit នេះមិនបានបញ្ជូនប្រាក់ពិត។

## Browser checklist

នៅ DevTools សូមផ្ទៀងផ្ទាត់ viewport 360, 390, 768, 1024 និង 1440 px។ ចេញពី Home ទៅ Catalog → Cart → Checkout ហើយបង្ហាញ Bakong KHQR និង Stripe Elements ជាផ្លូវផ្សេងៗ។ បើក History និង receipt ក្រោយ verification។ ក្នុង Admin សូមសាក keyboard focus ពេលបើក និងបិទ refund dialog, product upload/replace/remove និងមើល overflow ក្នុង transaction table។ កត់ Console errors និងថត screenshot desktop/mobile ក្រោយផ្ទៀងផ្ទាត់។

## ឯកសារដែលបានកែ

- Backend · `app/main.py`, `app/routers/stripe_payments.py`, `app/services/stripe_webhook.py`
- Frontend · `frontend/app/admin/stripe/page.tsx`, `frontend/app/catalog/page.tsx`, `frontend/app/catalog/[id]/page.tsx`, `frontend/app/history/page.tsx`, `frontend/app/stripe/[id]/page.tsx`, `frontend/components/stripe-checkout.tsx`, `frontend/lib/stripe-api.ts`
- Tests · `tests/test_stripe_sandbox.py`, `frontend/tests/payment.test.mjs`
- Documentation · `README.md`, `docs/architecture.md`, `docs/final-verification-matrix.md`, `docs/final-integration-audit.md`
