# ១០. Practical Demo និង REST API

ដំណើរការ setup ក្នុង README។ Swagger UI នៅ `/docs` និង OpenAPI JSON នៅ `/openapi.json`។ ប្រើ browser ដដែល ព្រោះ POST order ផ្ដល់ HttpOnly session cookie។ សម្រាប់ history កំណត់ `ADMIN_TOKEN` រួចចុច **Authorize**។ [FastAPI First Steps](https://fastapi.tiangolo.com/tutorial/first-steps/)

| Method | Path | លទ្ធផល |
|---|---|---|
| GET | `/health` | 200 process status |
| GET | `/health/bakong` | 200 mode និង configuration |
| GET | `/api/v1/products?currency=USD` | 200 catalog |
| POST | `/api/v1/orders` | 201 order និង cookie |
| GET | `/api/v1/orders/{id}` | 200 order និង items |
| POST | `/api/v1/orders/{id}/payments/khqr` | 200 active attempt ឬ attempt ថ្មី |
| GET | `/api/v1/payments/{id}/qr` | 200 PNG ឬ 409 inactive |
| GET | `/api/v1/payments/{id}` | 200 payment state |
| POST | `/api/v1/payments/{id}/verify` | 200 verified state ឬ 429/502/503/504 |
| GET | `/api/v1/orders/{id}/payment` | 200 latest attempt ឬ null |
| GET | `/api/v1/transactions?limit=30` | 200 admin-only history |

422 មានន័យថា invalid inputs ដូចជា quantity 0។ 401 ត្រូវការ session ឬ admin token។ 404 អាចកើតពី order មិនស្ថិតក្រោម session។ 409 សម្គាល់ order ineligible ឬ QR inactive។ 429 ត្រូវអាន Retry-After។ 502/503/504 មិនប្តូរ payment status។

```bash
demo_url=http://127.0.0.1:8001
demo_cookie=$(mktemp)
curl -fsS "$demo_url/health"
curl -fsS "$demo_url/health/bakong"
curl -fsS "$demo_url/api/v1/products?currency=USD"
demo_order=$(curl -fsS -c "$demo_cookie" -H 'Content-Type: application/json' \
  -d '{"currency":"USD","items":[{"product_id":1,"quantity":1}]}' "$demo_url/api/v1/orders")
demo_order_id=$(python -c 'import json,sys; print(json.load(sys.stdin)["id"])' <<< "$demo_order")
demo_payment=$(curl -fsS -b "$demo_cookie" -X POST "$demo_url/api/v1/orders/$demo_order_id/payments/khqr")
demo_payment_id=$(python -c 'import json,sys; print(json.load(sys.stdin)["payment_id"])' <<< "$demo_payment")
curl -fsS -b "$demo_cookie" "$demo_url/api/v1/orders/$demo_order_id"
curl -fsS -b "$demo_cookie" "$demo_url/api/v1/orders/$demo_order_id/payment"
curl -fsS -b "$demo_cookie" "$demo_url/api/v1/payments/$demo_payment_id"
curl -fsS -b "$demo_cookie" "$demo_url/api/v1/payments/$demo_payment_id/qr" -o /tmp/bakong-demo-qr.png
curl -fsS -b "$demo_cookie" -X POST "$demo_url/api/v1/payments/$demo_payment_id/verify"
read -rs demo_admin
printf 'header = "Authorization: Bearer %s"\n' "$demo_admin" | curl -fsS --config - "$demo_url/api/v1/transactions"
unset demo_admin
rm -f "$demo_cookie"
```

## សាកល្បងសម្រាប់ថ្នាក់

1. ជ្រើស USD → Iced Latte → quantity 1 → checkout។ បង្ហាញ PNG និងពិនិត្យ `qr_string` និង `md5` ក្នុង Swagger។ ប្ដូរទៅ KHR ហើយបង្ហាញ order ដាច់ដោយឡែក KHR 20,000។
2. ប្រើ `MOCK_SCENARIO=pending`។ កុំ scan QR។ ចុច Verify ហើយពិនិត្យ `PENDING`។
3. ប្រើ `MOCK_SCENARIO=paid` និង restart server។ បង្កើត order ថ្មី។ បង្ហាញ `MOCK PAYMENT` និង success រួចបង្ហាញ history។
4. ប្រើ `MOCK_SCENARIO=mismatch`។ Backend ទទួល amount ផ្សេង និងបង្ហាញ `REVIEW_REQUIRED`។
5. Verify payment ដែល `PAID` ម្ដងទៀត។ Transaction history មាន record ដដែល។
6. បង្កើត attempt រង់ចាំឱ្យផុតកំណត់ក្នុង `pending`។ ប្ដូរ scenario ទៅ `paid` រួច verify attempt ចាស់។ Validation បញ្ជូន late observation ទៅ review។

ដំណើរការ `python -m pytest -q`។ Tests គ្រប់គ្រង HTTPX response តាម MockTransport និង SQLite file ថ្មីក្នុង `tmp_path`។ PostgreSQL-specific locks និង indexes ត្រូវតែផ្ទៀងផ្ទាត់បន្ថែមលើ disposable Compose database មុនប្រើ real។ សាក concurrent request ពីរ សម្រាប់ order id និង session ដូចគ្នា ហើយផ្ទៀងផ្ទាត់ថាទទួល payment id ដូចគ្នា។ ដំណើរការ `alembic check` ដើម្បីពិនិត្យ schema drift។ [Pytest](https://docs.pytest.org/) · [HTTPX MockTransport](https://www.python-httpx.org/advanced/transports/)

## Troubleshooting និង Real Demo

- DB connection refused → `docker compose ps`, ពិនិត្យ port 55432 និង `DATABASE_URL`។
- Tables missing → `alembic upgrade head`។
- Checkout 401 → បង្កើត order ពី hostname ដូចគ្នា និងបិទ `SECURE_COOKIES` តែក្នុង local HTTP។
- 429 → រង់ចាំ Retry-After។ 502 authentication → ពិនិត្យ token environment និងសិទ្ធិជាមួយ provider។
- QR អានមិនបាន → ពិនិត្យ app support, merchant profile, currency និង expiration។
- Real demo → ទទួលសិទ្ធិពី NBC ឬធនាគារ និងបញ្ជាក់ environment, current quota និង account profile។ ប្រៀបធៀប payload ជាមួយ official KHQR SDK។ Lookup unpaid QR ដើម្បីត្រួតពិនិត្យ authentication។ បន្ទាប់ពីមាន explicit permission សម្រាប់ real-money transfer ទើបបញ្ជាក់ក្នុង supported app។ ប្រៀបធៀប API response, database និង bank statement។ [NBC QR Payment Integration](https://bakong.nbc.gov.kh/download/QR%20Payment%20Integration.pdf)

## ផ្ទៀងផ្ទាត់ MD5 និង environment ពេលបង្ហាញ

បន្ទាប់ពីដំណើរការ cURL flow ខាងលើ អាចពិនិត្យថា stored MD5 ត្រូវនឹង exact QR payload ដោយ command នេះ។

```bash
python -c 'import hashlib,json,sys; p=json.load(sys.stdin); assert hashlib.md5(p["qr_string"].encode(), usedforsecurity=False).hexdigest() == p["md5"]; print(p["mode"], p["status"], "MD5 matches")' <<< "$demo_payment"
```

ដំបូងប្រើ `BAKONG_MODE=mock` និង `MOCK_SCENARIO=paid` ដើម្បីបង្ហាញ success និង history record ដែលមាន `mode=mock`។ បន្ទាប់មកប្រើ DB និង account ដែលអនុញ្ញាតសម្រាប់ real demo។ ដំណើរការ `python -m scripts.check_bakong_account`។ បង្កើត order ថ្មី បង្ហាញ checkout QR រួច verify មុនពេលបង់។ ប្រសិនបើ NBC ឆ្លើយថារក transaction មិនឃើញ Order នៅ `PENDING` ក្នុង payment window។ វាបញ្ជាក់ read-only lookup សម្រាប់ demo នោះ។ ដើម្បីបង្ហាញ real paid state ប្រើតែ transaction ដែលអនុញ្ញាត និងអ្នកបង់បញ្ជាក់ដោយផ្ទាល់ក្នុង banking app។ ប្រៀបធៀប amount, currency និង hash ជាមួយ statement ហើយពិនិត្យថា history បង្ហាញ `mode=real`។

## Production Individual KHQR · USD 0.01 និង KHR 100

1. ដំណើរការ `BAKONG_MODE=mock python -m pytest -q` ក្នុង project virtual environment។ នៅពេលបង្ហាញ Mock checkout សូមប្រើ DB សម្រាប់ mock។
2. បញ្ចូល renewed token ក្នុង local `.env`។ ប្រើ `BAKONG_MODE=real`, `BAKONG_API_BASE_URL=https://api-bakong.nbc.gov.kh`, និងទុក Merchant ID និង Acquiring Bank ទទេសម្រាប់ Individual tag 29។ ដំណើរការ `python -m scripts.check_bakong_account`។
3. ដំណើរការ `docker compose up -d --wait`។ ប្រសិនបើ DB `coffee` មាន Mock transactions សូមបង្កើត database ដាច់ដោយឡែកមួយដង ដោយ `docker compose exec -T postgres createdb -U coffee coffee_real`។ ក្នុង `.env` កំណត់ `DATABASE_URL=postgresql+psycopg://coffee:local-dev-placeholder@127.0.0.1:55432/coffee_real`។ ដំណើរការ `alembic upgrade head` រួច `uvicorn app.main:app --host 127.0.0.1 --port 8001`។
4. បើក `http://127.0.0.1:8001/` ជ្រើស USD និង **KHQR Test Payment** ចំនួន 1 រួច Checkout។ ទុក tab នេះបើក។ QR បង្ហាញ USD 0.01, receiver និង payment reference។ `/docs` បង្ហាញ Payment API និង fields `qr_string`, `md5`, `status` និង `transaction_validated`។
5. ចុច Verify មុន scan។ បន្ទាប់ពី NBC ឆ្លើយថារក transaction មិនឃើញ ស្ថានភាពនៅ `PENDING` ក្នុង payment window។ API error ត្រូវបង្ហាញដោយឡែក។ កុំប្រើ Network error ជាភស្តុតាងថា payment មិនបានកើតឡើង។
6. Scan ដោយ banking app ដែលគាំទ្រ KHQR ហើយពិនិត្យ receiver, currency និង USD 0.01 មុនបញ្ជាក់ដោយដៃ។ បើ app បដិសេធ minimum amount សូមផ្អាក និងសួរគ្រឹះស្ថាន។ USD 0.01 អាច encode ក្នុង KHQR បាន ប៉ុន្តែ acceptance អាស្រ័យលើគ្រឹះស្ថាន និង app។
7. ប្រើ Verify នៅ checkout ដដែល។ `status: PAID` និង `transaction_validated: true` បង្ហាញក្រោយ verification បានជោគជ័យ។ សម្រាប់ duplicate test ហៅ verify endpoint ដដែលម្ដងទៀតក្នុង Swagger ដែលប្រើ browser session ដូចគ្នា។ History ត្រូវមាន hash តែមួយ។
8. ត្រឡប់ទៅម៉ឺនុយ ហើយជ្រើស **Pay ៛100 KHR**។ បង្កើត order ថ្មី និងធ្វើជំហាន Verify មុនបង់ → scan → ពិនិត្យ ៛100 និង receiver → បញ្ជាក់ដោយដៃ → Verify ម្ដងទៀត។ ផ្ទៀងផ្ទាត់ថា order ID, payment ID, reference និង MD5 ខុសពី USD។ បើ app បដិសេធ minimum amount សូមផ្អាក។
9. ដាក់ independent admin secret ក្នុង `ADMIN_TOKEN`, restart API និងប្រើ **Authorize** ក្នុង Swagger ដើម្បីមើល `GET /api/v1/transactions`។ ពិនិត្យ `mode=real`, amount, currency, transaction hash និង payment ID។ `GET /api/v1/payments/{id}` បង្ហាញ MD5 និង `GET /api/v1/orders/{id}` បង្ហាញ order status។

[Production portal](https://api-bakong.nbc.gov.kh/) · [NBC Individual Dynamic KHQR](https://bakong.nbc.gov.kh/download/KHQR/integration/KHQR%20Content%20Guideline%20v.1.3.pdf#page=8)

ក្នុង Swagger ប្រើ `GET /api/v1/products?currency=USD` ដើម្បីរក ID របស់ **KHQR Test Payment** បន្ទាប់ពី migration `0004`។ ឧទាហរណ៍បើ ID ដែលបានទទួលគឺ `7` សូមផ្ញើ request ទៅ `POST /api/v1/orders`។

```json
{"currency":"USD","items":[{"product_id":7,"quantity":1}]}
```

បន្ទាប់ពី Generate KHQR response មាន fields ដូចខាងក្រោម។ Verify ប្រើ payment ID ពី response ហើយ backend អាន MD5 ពី Database។

```json
{"amount":"0.01","currency":"USD","mode":"real","status":"PENDING","transaction_validated":false}
```

### cURL សម្រាប់ Test A និង Test B

ប្រើ browser flow ខាងលើសម្រាប់ scan។ Commands ខាងក្រោមបង្កើត order ទាំងពីរ និងធ្វើ unpaid lookup តាម API។ វារក product ID ពី catalog ទៅតាម currency និងរក្សា session cookie ក្នុងឯកសារបណ្ដោះអាសន្ន។

```bash
(
  set -e
  demo_dir=$(mktemp -d)
  trap 'rm -rf "$demo_dir"' EXIT
  demo_url=http://127.0.0.1:8001
  for currency in USD KHR; do
    payload=$(curl -fsS "$demo_url/api/v1/products?currency=$currency" |
      python -c 'import json,sys; p=next(p for p in json.load(sys.stdin) if p["name"] == "KHQR Test Payment"); print(json.dumps(dict(currency=p["currency"],items=[dict(product_id=p["id"],quantity=1)])))')
    order=$(curl -fsS -c "$demo_dir/$currency.cookie" -H 'Content-Type: application/json' -d "$payload" "$demo_url/api/v1/orders")
    order_id=$(python -c 'import json,sys; print(json.load(sys.stdin)["id"])' <<< "$order")
    payment=$(curl -fsS -b "$demo_dir/$currency.cookie" -X POST "$demo_url/api/v1/orders/$order_id/payments/khqr")
    payment_id=$(python -c 'import json,sys; print(json.load(sys.stdin)["payment_id"])' <<< "$payment")
    curl -sS -b "$demo_dir/$currency.cookie" -X POST "$demo_url/api/v1/payments/$payment_id/verify" |
      python -c 'import json,sys; d=json.load(sys.stdin); print({k: d[k] for k in ("mode","amount","currency","status","detail") if k in d})'
    sleep 5
  done
)
```

ក្នុង Swagger ប្រើ browser session ដដែលសម្រាប់ order និង payment។ សម្រាប់ KHR សូមជ្រើស product ID ពី `GET /api/v1/products?currency=KHR` ហើយផ្ញើ `currency: KHR` ពេលបង្កើត order។ Pending response មាន `amount: "100"`, `currency: "KHR"`, `status: "PENDING"` និង `transaction_validated: false`។ ក្រោយ actual verification ជោគជ័យ រំពឹង `status: "PAID"` និង `transaction_validated: true`។

Account lookup បញ្ជាក់តែ account existence។ ដើម្បីផ្ទៀងផ្ទាត់ទាំង USD និង KHR សូមពិនិត្យ USD/KHR receiving wallet ក្នុង app ឬសួរ participating institution អំពី currency support និង minimum amount។ NBC manual បង្ហាញឧទាហរណ៍ KHR 100 សម្រាប់ receive QR។ [NBC Bakong Mobile User Manual](https://bakong.nbc.gov.kh/download/Bakong_mobile_user_manual.pdf#page=17)

### លទ្ធផលរំពឹងក្រោយ real verification

ប្រើ response ខាងក្រោមជាគំរូសម្រាប់ប្រៀបធៀបជាមួយលទ្ធផលដែល API ត្រឡប់ពិតប្រាកដ។

```json
{"mode":"real","amount":"0.01","currency":"USD","status":"PAID","transaction_validated":true}
{"mode":"real","amount":"100","currency":"KHR","status":"PAID","transaction_validated":true}
```

សាកល្បង currency buttons ដោយ `node --test tests/test_currency_menu.mjs` ប្រសិនបើមាន Node.js។ Test នេះប្រើ catalog responses សាកល្បង និងផ្ទៀងផ្ទាត់ថា order request ផ្ញើ currency, product ID និង quantity ដោយគ្មាន price ពី browser។

## Demo តាម Next.js

1. ចាប់ផ្ដើម PostgreSQL port 55432 និង FastAPI port 8001។ បើក Next.js នៅ `http://127.0.0.1:3000`។ [Setup](../README.md)
2. នៅ Catalog ជ្រើស USD ហើយដាក់ **KHQR Test Payment** ចូលកន្ត្រកចំនួនមួយ។ នៅ Cart ពិនិត្យ **$0.01 USD** ហើយបង្កើត order។ Checkout បង្ហាញ amount ដែល Backend បានរក្សាទុក។ ចុចបង្កើត KHQR។
3. នៅ Payment page ពិនិត្យ receiver, reference, countdown និង `PENDING`។ Automatic polling និង Verify Payment ប្រើ Backend ដើម្បីត្រួតពិនិត្យ។ សម្រាប់ real demo សូមពិនិត្យអ្នកទទួល និងចំនួនទឹកប្រាក់ក្នុង banking app មុនបញ្ជាក់ដោយដៃ។
4. ក្រោយ Backend ផ្ទៀងផ្ទាត់ transaction បានជោគជ័យ ចុចមើល Payment Success។ History បង្ហាញ attempt របស់ checkout session នេះ។ បើទទួល API error ទំព័របង្ហាញ error ហើយអាចសាក Verify ម្ដងទៀតក្រោយ cooldown។
5. ធ្វើជំហានដដែលសម្រាប់ KHR និងពិនិត្យ **៛100 KHR**។ ប្រើ order ថ្មី ដើម្បីទទួលបាន reference និង MD5 ថ្មី។
6. ចូល Admin Dashboard ដោយប្រើ dashboard password។ បង្ហាញ payment ID, hash, status និង revenue ដាច់ដោយឡែកតាម currency។ Transaction timestamp ទុកទទេក្នុង UI ប្រសិនបើ Backend គ្មានតម្លៃនេះ។ Backend API នៅតែទាមទារ Admin Bearer Token។

## Admin Products API

បើក Swagger UI នៅ port 8001 ហើយចុច **Authorize** សម្រាប់ endpoints `/api/v1/admin/products`។ Admin Products UI នៅ `/admin/products` ប្រើ signed Admin session និង server-side proxy។ Backend Bearer Token នៅ server។ Admin Transactions នៅ `/admin`។

| Method | Endpoint | លទ្ធផល |
|---|---|---|
| GET | `/api/v1/products?currency=USD` ឬ `KHR` | Active catalog តាម currency ជាមួយ `image_url` |
| GET | `/api/v1/products/{id}` | Active product detail ឬ 404 |
| GET | `/api/v1/admin/products?q=&before=&limit=25` | Search និង cursor pagination រួមទាំង inactive products |
| POST | `/api/v1/admin/products` | 201 និង rows ដែលបានបង្កើត |
| PATCH | `/api/v1/admin/products/{id}` | កែ name, description, price ឬ is_active ក្នុង row |
| DELETE | `/api/v1/admin/products/{id}` | 204 ហើយ deactivate row |
| POST | `/api/v1/admin/products/{id}/image` | Multipart field `file` និង updated product |
| DELETE | `/api/v1/admin/products/{id}/image` | 204 លុបរូបភាព ឬ 404 ប្រសិនបើគ្មាន |
| GET | `/uploads/products/{key}` | Optimized WebP ឬ 404 |

Create body សម្រាប់ផលិតផលពីររូបិយប័ណ្ណ៖

```json
{"name":"Filter Coffee","description":"House brew","prices":{"USD":"3.00","KHR":"12000"},"is_active":true}
```

Patch body សម្រាប់ row USD៖

```json
{"price":"3.50"}
```

ប្រើ string values សម្រាប់ prices។ USD មានរហូតដល់ 2 decimal places។ KHR ជាចំនួនគត់។ Upload ទទួល JPEG, PNG និង WebP ហើយ server អាន content របស់ឯកសារ។ Default limit 5 MiB, max side 6000 និង max 16 million pixels។ Output WebP មាន max side 1600 ហើយមិនរក្សា image metadata។ UUID keys បង្កើតនៅ server។ ពេល replace image ចាស់ត្រូវបានសម្អាតក្រោយ DB commit។ ប្រសិនបើ DB update បរាជ័យ service សម្អាត file ថ្មី។ សាក deactivate product ហើយពិនិត្យថាវាបាត់ពី Catalog ខណៈ order និង payment ចាស់នៅដដែល។ [FastAPI UploadFile](https://fastapi.tiangolo.com/tutorial/request-files/) · [Pillow Security](https://pillow.readthedocs.io/en/stable/handbook/security.html)
