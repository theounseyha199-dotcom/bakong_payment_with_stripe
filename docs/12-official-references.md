# ១២. Official References និង Course Checklist

## ប្រភព

- NBC ពិពណ៌នា ecosystem, participating institutions និង KHQR interoperability។ [Bakong Official Site](https://bakong.nbc.gov.kh/en/)
- NBC ពិពណ៌នា prerequisites, SIT និង Production, token registration និង renewal, និងផ្លូវ payment flow។ [QR Payment Integration](https://bakong.nbc.gov.kh/download/QR%20Payment%20Integration.pdf)
- NBC បង្ហាញ request/response contract និង error examples សម្រាប់ MD5, full hash និង short hash។ [Bakong Open API Document](https://bakong.nbc.gov.kh/download/KHQR/integration/Bakong%20Open%20API%20Document.pdf)
- NBC បង្ហាញ tag 29/30, static/dynamic examples និង CRC។ [KHQR Content Guideline](https://bakong.nbc.gov.kh/download/KHQR/integration/KHQR%20Content%20Guideline%20v.1.3.pdf)
- NBC បង្ហាញ currency, merchant fields និង expiration tag។ [KHQR SDK Document](https://bakong.nbc.gov.kh/en/download/KHQR/integration/KHQR%20SDK%20Document.pdf)
- EMVCo កំណត់ Merchant-Presented QR standard។ [EMVCo QR Codes](https://www.emvco.com/emv-technologies/qr-codes/)
- Card lifecycle និង gateway roles ប្រើ provider documentation។ [Stripe Payments](https://docs.stripe.com/payments) · [Authorization and Capture](https://docs.stripe.com/payments/place-a-hold-on-a-payment-method)

## Checklist តាមលំដាប់ Course

| លក្ខខណ្ឌ | ទីតាំង និង Verification |
|---|---|
| 1.1 Gateway definition · flow/lifecycle · architecture · methods | [01 Fundamentals](01-payment-gateway-fundamentals.md) · Slides 1–4 |
| 1.2 Bakong · KHQR · API · Generate · Verify · Validate | [02 Bakong](02-bakong-overview.md) · [03 KHQR](03-khqr-payment.md) · [04 API](04-bakong-api-integration.md) · [05 Generate](05-generate-khqr.md) · [06 Verify](06-payment-status-verification.md) · [07 Validate](07-transaction-validation.md) |
| 2–3 Coffee shop flow និង stack | `app`, `requirements.txt`, `docker-compose.yml`, `README.md` |
| 4 Research មុន implementation | Sources ខាងលើ និង 04។ Current quota, credential scope និង live behavior ត្រូវការការបញ្ជាក់ពី NBC |
| 5–7 Fundamentals, Bakong, KHQR | Docs 01–03 រួមទាំង Mermaid diagrams |
| 8 FastAPI layers, project setup និង Arch Linux | [README](../README.md) · [08 System Architecture](08-system-architecture.md) |
| 9 HTTPX, modes, token, errors, health, safe retries | `bakong_client.py`, `config.py`, `main.py`, Doc 04 |
| 10 Dynamic KHQR, exact payload/hash, PNG, duplicate creation | `khqr_service.py`, `payment_service.py`, Doc 05, tests |
| 11 Verification status, polling, timeout និង limits | `payment_service.py`, `checkout.js`, Doc 06 |
| 12 Validation, amount/currency/receiver/hash/time/replay | `transaction_validation.py`, Doc 07, tests |
| 13 PostgreSQL, tables, indexes, atomic updates, migration និង ERD | `models`, `alembic`, Doc 09 |
| 14 REST API, auth, Swagger, curl | `routers`, `schemas`, `auth.py`, Doc 10 |
| 15 Responsive checkout, mock label, pending/success/expiration | `templates`, `static` |
| 16 Automated tests និង demo 1–6 | `tests`, Doc 10។ Authenticated real test រង់ចាំ credentials និងការអនុញ្ញាត |
| 17 Security | Docs 04, 06–09 និង authorization ក្នុង app |
| 18 Khmer docs, slides, voice-over, Q&A, errors និង sources | Docs 01–12 |
| 19–20 Workspace isolation, reports, setup និង deliverables | Dedicated project directory, README និង final report |
