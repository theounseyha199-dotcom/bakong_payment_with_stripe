# GM Coffee · Stripe Sandbox Demo និង Khmer Voice-over

## Setup លើ Arch Linux

ប្រើ `.env` និង `frontend/.env.local` ដែលមានស្រាប់។ បំពេញ `STRIPE_MODE=sandbox`, `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_APP_ORIGIN=http://127.0.0.1:3000` ក្នុង Backend។ ដាក់ publishable test key ដូចគ្នាក្នុង `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` នៅ Frontend។ សម្រាប់ Webhook ដាក់ `STRIPE_WEBHOOK_SECRET` ពី CLI listener។ រក្សា `DATABASE_URL` ដែលចង្អុលទៅ PostgreSQL លើ 55432 និង database `coffee_real` ក្នុង Backend `.env`។

```bash
cd bakong-payment-demo
source .venv/bin/activate
uv pip install -r requirements.txt
docker compose up -d --wait postgres
alembic upgrade head
alembic current
python -m scripts.check_stripe
uvicorn app.main:app --host 127.0.0.1 --port 8001
```

```bash
cd bakong-payment-demo/frontend
npm ci
npm run dev
```

បើក [GM Coffee](http://127.0.0.1:3000), [Admin](http://127.0.0.1:3000/admin) និង [Swagger UI](http://127.0.0.1:8001/docs)។ ប្រើ hostname ដូចគ្នានៅ Frontend និង Stripe return URL។

### Stripe CLI សម្រាប់ Arch Linux x86_64

ប្រើ official binary ពី [Stripe CLI Release v1.56.1](https://github.com/stripe/stripe-cli/releases/tag/v1.56.1)។ សម្រាប់ ARM64 ប្រើ binary ARM64 និង checksum ពី release ដូចគ្នា។

```bash
stripe_cli_dir=$(mktemp -d)
curl --fail --location --output "$stripe_cli_dir/stripe.tar.gz" \
  https://github.com/stripe/stripe-cli/releases/download/v1.56.1/stripe_1.56.1_linux_x86_64.tar.gz
printf '%s  %s\n' f105af14db9942a273eecaa3b2636540d5462705bf6993becf8d0c29a40b3d0f "$stripe_cli_dir/stripe.tar.gz" | sha256sum -c - &&
tar -xzf "$stripe_cli_dir/stripe.tar.gz" -C "$stripe_cli_dir" &&
install -Dm755 "$stripe_cli_dir/stripe" "$HOME/.local/bin/stripe"
"$HOME/.local/bin/stripe" version
"$HOME/.local/bin/stripe" login
"$HOME/.local/bin/stripe" listen --forward-to http://127.0.0.1:8001/webhooks/stripe
```

ជ្រើស Stripe Sandbox ដូចគ្នានឹង Backend ពេល CLI login។ ចម្លង signing secret ពី CLI ទៅ Backend `.env` ជាលក្ខណៈឯកជន រួច restart FastAPI។ សម្រាប់ការបង្ហាញ Webhook ប្រើខ្សែ checkout របស់ GM Coffee។ `stripe trigger` បង្កើត independent fixtures ដែលជាទូទៅគ្មាន metadata ភ្ជាប់ទៅ order របស់ GM Coffee។ [Stripe CLI](https://docs.stripe.com/cli/install) [Webhook forwarding](https://docs.stripe.com/webhooks)

## បទបង្ហាញជាក់ស្តែង

ប្រើតែ test cards ខាងក្រោម ជាមួយ future expiry និង CVC សាកល្បង។ [Official Stripe test cards](https://docs.stripe.com/testing?testing-method=card-numbers)

| # | អនុវត្ត | Khmer voice-over |
|---|---|---|
| 1 | `docker compose up -d --wait postgres` | «ខ្ញុំចាប់ផ្ដើម PostgreSQL ដើម្បីរក្សាទុក order, payment, refund និង event។» |
| 2 | `alembic upgrade head` ហើយបើក FastAPI 8001 | «Migration បន្ថែម Stripe tables និង SKU ដោយរក្សា historical orders។» |
| 3 | បើក Next.js 3000 | «Customer ប្រើ GM Coffee សម្រាប់ទិញ និងផ្ទៀងផ្ទាត់ការទូទាត់។» |
| 4 | `python -m scripts.check_stripe` | «Connection check អានពី Stripe Sandbox ដោយមិនបង្ហាញ credentials។» |
| 5 | បើក Dashboard account picker, Sandbox, API Keys និង Workbench | «ខ្ញុំជ្រើស Sandbox សម្រាប់ demo។ Workbench អាចបង្ហាញ API requests ដែលត្រូវគ្នានឹង SDK។» |
| 6 | បង្កើត USD order មួយពី Stripe Test Payment ហើយចាប់ផ្ដើម checkout | «Backend map guest session មួយទៅ Stripe Customer មួយ។ ខ្ញុំអាចមើលវាក្នុង Customers។» |
| 7 | ជ្រើស Payment Element | «FastAPI បង្កើត PaymentIntent សម្រាប់ 100 cents ពី Backend catalog។» |
| 8 | បង្ហាញ Stripe Payment Element និង optional save checkbox | «Stripe.js ប្រមូលកាតនៅក្នុង iframe។ ការរក្សាទុកកាតសាកល្បងប្រើ consent។» |
| 9 | បង្កើត order ផ្សេង និងជ្រើស hosted Checkout | «Checkout Session បង្កើត underlying Intent និងផ្តល់ URL របស់ Stripe។» |
| 10 | ប្រើ `4242 4242 4242 4242` | «បន្ទាប់ពី Stripe បញ្ជាក់ Backend ផ្ទៀងផ្ទាត់ amount និង capture មុន `PAID`។» |
| 11 | ប្រើ `4000 0000 0000 0002` | «Card decline អាចសាកល្បងកាតផ្សេងលើ Intent ដដែល។» |
| 12 | ប្រើ `4000 0000 0000 9995` | «Insufficient funds បង្ហាញ error ហើយ order នៅរង់ចាំ។» |
| 13 | ប្រើ `4000 0025 0000 3155` ក្នុង order សាកល្បងថ្មី | «3D Secure បង្ហាញ challenge។ សូមសាកល្បងទាំង succeed និង fail ដោយប្រើ order ដាច់ៗ។» |
| 14 | ត្រឡប់ទៅ app ហើយចុច Verify | «Backend ប្រើ stored IDs និង Stripe API ដើម្បីរកលទ្ធផលបច្ចុប្បន្ន។» |
| 15 | មើល Stripe CLI forward log | «CLI បញ្ជូន Stripe event ទៅ local webhook។» |
| 16 | ពិនិត្យ HTTP 200 ក្រោយ event ដែលមាន signature | «FastAPI ផ្ទៀងផ្ទាត់ Stripe signature ជាមុន ហើយកត់ Event ID ម្ដង។» |
| 17 | បង្ហាញ PostgreSQL queries ខាងក្រោម និង Workbench Events | «Database បង្ហាញ transaction validation និង event ID ដែលអាចតាមដានបាន។» |
| 18 | Refund USD 0.25 ក្នុង order PAID ដំបូង | «Partial Refund ចំនួន 25 cents ទុក 75 cents ដែលអាចសងវិញ។» |
| 19 | Full Refund លើ order PAID ផ្សេង | «Full Refund ចំនួន 100 cents ទុកសូន្យ បន្ទាប់ពី Stripe បញ្ជាក់។» |
| 20 | បើក customer history និង print receipt | «អតិថិជនឃើញ order និង Sandbox receipt របស់ session ខ្លួន។» |
| 21 | បើក Admin > Stripe Sandbox និង Dashboard > Refunds | «Admin ឃើញ Intent, Session, Charge, validation និង Refund history។» |
| 22 | ប្រៀបធៀប Sandbox Stripe និង Bakong real USD/KHR | «Stripe Sandbox volume, Bakong real revenue និង Bakong mock volume មានស្ថិតិដាច់ៗ។» |

```bash
docker compose exec -T postgres psql -U coffee -d coffee_real -c \
  'SELECT reference, mode, amount_minor, currency, status, verified_at FROM stripe_payments ORDER BY created_at DESC LIMIT 10;'
docker compose exec -T postgres psql -U coffee -d coffee_real -c \
  'SELECT event_type, created_at FROM stripe_webhook_events ORDER BY created_at DESC LIMIT 10;'
docker compose exec -T postgres psql -U coffee -d coffee_real -c \
  'SELECT amount_minor, status, created_at FROM stripe_refunds ORDER BY created_at DESC LIMIT 10;'
```

រៀបរាប់ទ្រឹស្តីតាមលំដាប់លេខ 1–28 ក្នុង [Requirements Traceability](stripe-traceability.md) មុនបន្តទៅ Practical Demo។
