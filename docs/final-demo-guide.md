# Final Demo Guide និង Khmer Voice-over

## ចាប់ផ្តើម

```bash
cd bakong-payment-demo
source .venv/bin/activate
docker compose up -d --wait
alembic upgrade head
alembic current
python -m scripts.check_bakong_account
uvicorn app.main:app --host 127.0.0.1 --port 8001
```

ក្នុង terminal ទីពីរ៖

```bash
cd bakong-payment-demo/frontend
npm ci
npm run dev
```

ប្រើ [Coffee Shop](http://127.0.0.1:3000/), [Swagger UI](http://127.0.0.1:8001/docs) និង [Admin](http://127.0.0.1:3000/admin)។ Backend real configuration ត្រូវចង្អុលទៅ `coffee_real`។ Admin login ប្រើ dashboard password ដែលបានកំណត់ក្នុង local environment។ [Setup](../README.md#run-the-application)

| ជំហាន | សកម្មភាព និងភស្តុតាង | Khmer voice-over |
|---|---|---|
| 1 | បង្ហាញ services, port 3000, 8001 និង 55432 និង migration revision 0004។ | «Next.js ជា checkout UI។ FastAPI ពិនិត្យទិន្នន័យ និង PostgreSQL រក្សា payment state»។ |
| 2 | នៅ Catalog ជ្រើស USD, KHQR Test Payment ចំនួន 1 ហើយបង្កើត order។ | «ខ្ញុំជ្រើស USD។ Cart បង្ហាញ $0.01 ហើយ Backend គណនាតម្លៃពី catalog»។ |
| 3 | បង្កើត USD KHQR។ បង្ហាញ payment reference និង Swagger `GET /api/v1/payments/{id}` សម្រាប់ MD5។ | «Backend បង្កើត payload code 840 និងគណនា MD5 ពី exact payload»។ |
| 4 | ចុច Verify មុនបង់។ ប្រសិនបើ API ឆ្លើយ not found ក្នុង payment window នោះ payment នៅ PENDING។ | «Verify រកមើល transaction។ Lookup error បង្ហាញថាមិនអាចផ្ទៀងផ្ទាត់បាន»។ |
| 5 | Scan USD QR ក្នុង banking app។ ពិនិត្យ receiver និង USD 0.01។ បញ្ជាក់ដោយដៃបើត្រឹមត្រូវ។ | «ខ្ញុំពិនិត្យអ្នកទទួល និងចំនួនប្រាក់ក្នុង app មុនបញ្ជាក់»។ |
| 6 | Verify USD attempt ដដែល។ បើ Backend ទទួល និង validate transaction ជោគជ័យ បង្ហាញ Payment Success។ | «ខ្ញុំប្រើ payment ID ដដែល។ Success បង្ហាញក្រោយ Backend បញ្ជាក់ validation»។ |
| 7 | ត្រឡប់ទៅ Catalog ជ្រើស KHR, KHQR Test Payment ចំនួន 1 ហើយបង្កើត order ថ្មី។ | «KHR ៛100 ជាតម្លៃដាច់ដោយឡែកក្នុង catalog»។ |
| 8 | បង្កើត KHR KHQR និងបង្ហាញ reference និង MD5 ថ្មី។ | «KHQR ថ្មីប្រើ code 116 និង MD5 ខុសពី USD»។ |
| 9 | Verify KHR មុនបង់។ បង្ហាញ PENDING នៅពេល provider រកមិនឃើញ transaction។ | «នេះជាការផ្ទៀងផ្ទាត់ KHR មុនពេលមានការផ្ទេរប្រាក់»។ |
| 10 | Scan KHR, ពិនិត្យ receiver និង ៛100 ហើយបញ្ជាក់ដោយដៃតែពេលត្រឹមត្រូវ។ | «ខ្ញុំពិនិត្យ currency និង amount មុនចុចបង់»។ |
| 11 | Verify KHR attempt ដដែល។ បង្ហាញលទ្ធផលដែល Backend ត្រឡប់ពិតប្រាកដ។ | «Backend ប្រៀបធៀប receiver, hash, KHR និង amount 100 មុន update PAID»។ |
| 12 | បង្ហាញ Payment History និង Admin Dashboard។ ប្រៀបធៀប reference, hash, states និង currency revenue។ | «History ប្រើ Checkout session។ Admin API ត្រូវមានសិទ្ធិ ហើយគណនាចំណូល USD និង KHR ដោយឡែក»។ |
| 13 | Verify PAID attempt ម្ដងទៀត។ ពិនិត្យ hash នោះមានតែមួយ record។ | «Retry ត្រឡប់លទ្ធផលដដែល។ Unique constraint ទប់ស្កាត់ការកត់ transaction ស្ទួន»។ |

សម្រាប់ពិនិត្យ DB តាម local Docker session៖

```bash
docker compose exec -T postgres psql -U coffee -d coffee_real -c \
  "SELECT p.payment_reference,p.currency,p.expected_amount,p.status,t.transaction_hash,t.validation_status FROM payments p LEFT JOIN transaction_records t ON t.payment_id=p.id WHERE p.mode='real' ORDER BY p.created_at DESC LIMIT 10;"
```

បើ provider ទាមទារ minimum amount ខ្ពស់ជាង requested amount សូមផ្អាក។ បើ live API មិនអាចភ្ជាប់ សូមបង្ហាញ mock flow ដោយប្រើ database ដាច់ដោយឡែក និងស្លាក MOCK PAYMENT។ កុំ scan mock QR។ [Mock និង API examples](10-practical-demo.md)
