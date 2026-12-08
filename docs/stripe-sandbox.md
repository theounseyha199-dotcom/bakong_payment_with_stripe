# GM Coffee · Stripe Sandbox

Stripe ផ្តល់ Payment APIs និង Dashboard សម្រាប់ Card payments, Checkout, Elements និងការគ្រប់គ្រង Refund។ GM Coffee ប្រើ Stripe Sandbox សម្រាប់ការសិក្សា និងរក្សា Bakong KHQR សម្រាប់ការទូទាត់តាមគណនី USD និង KHR។ Stripe Sandbox ប្រើផលិតផលដាច់ដោយឡែកតម្លៃ USD 1.00 និងចំនួន 1។ Stripe បង្ហាញ minimum USD 0.50 សម្រាប់ USD settlement។ ការទទួលយកលើគណនី និង settlement currency ជាក់ស្តែងត្រូវផ្ទៀងផ្ទាត់ក្នុង Sandbox។ [Stripe currency minimums](https://docs.stripe.com/currencies)

## Architecture និង lifecycle

```mermaid
sequenceDiagram
    participant C as Next.js customer
    participant A as FastAPI
    participant D as PostgreSQL
    participant S as Stripe Sandbox
    C->>A: Create USD order from Stripe SKU
    A->>D: Store STRIPE demo order and minor-unit amount
    C->>A: Start one payment flow
    A->>D: Reserve unique attempt for order
    A->>S: Create Customer and Checkout Session or PaymentIntent
    A-->>C: Hosted URL or owner-only client_secret
    C->>S: Stripe-hosted card collection and 3DS
    S->>A: Signed webhook
    A->>S: Retrieve current Session / Intent / Charge
    A->>D: Atomically commit event and validated payment
    C->>A: Reconcile and retrieve customer status
```

```mermaid
erDiagram
    ORDERS ||--o{ PAYMENTS : bakong_attempts
    ORDERS ||--o| STRIPE_PAYMENTS : sandbox_attempt
    STRIPE_CUSTOMERS o|--o{ STRIPE_PAYMENTS : customer
    STRIPE_PAYMENTS ||--o{ STRIPE_REFUNDS : refunds
    PAYMENTS ||--o{ TRANSACTION_RECORDS : bank_transactions
    STRIPE_WEBHOOK_EVENTS {
        string event_id PK
        string event_type
        datetime created_at
    }
```

- **PaymentMethod** តំណាងឱ្យកាតដែល Stripe ប្រមូល។ **Customer** តំណាងឱ្យ guest session មួយ។ ការរក្សាទុកកាតសម្រាប់ on-session ប្រើ consent checkbox នៅ Elements។ **SetupIntent** រៀបចំ PaymentMethod សម្រាប់ប្រើពេលក្រោយដោយគ្មានការទូទាត់ភ្លាម។ GM Coffee បង្ហាញការរក្សាទុកក្នុង PaymentIntent ដោយ `setup_future_usage`។ [Stripe save and reuse](https://docs.stripe.com/payments/save-and-reuse)
- **PaymentIntent** តាមដានការទូទាត់ពី `requires_payment_method`, `requires_confirmation`, `requires_action`, `processing`, `requires_capture` ទៅ `succeeded` ឬ `canceled`។ Card decline អាចឱ្យសាកល្បងកាតផ្សេងលើ Intent ដដែល។ Stripe.js ប្រើ `confirmPayment` សម្រាប់ 3D Secure។ [PaymentIntents](https://docs.stripe.com/api/payment_intents) [Stripe.js](https://docs.stripe.com/js/payment_intents/confirm_payment)
- Payment Element ផ្ទុក Stripe.js ពី Stripe domain ដោយផ្ទាល់ក្នុង React component។ npm registry នៅ workspace នេះមិនអនុញ្ញាតឱ្យដំឡើង React Stripe.js wrapper។
- **Checkout Session** បង្កើត underlying PaymentIntent នៅ Stripe។ Billing page ត្រឡប់មកវិញ ហើយ Backend ទាញ Session, Intent, និង Charge ដើម្បីផ្ទៀងផ្ទាត់ `livemode=false`, Customer, metadata, currency, amount, capture និង provider IDs មុនកំណត់ `PAID`។ [Checkout Sessions](https://docs.stripe.com/api/checkout/sessions/create)
- Python SDK `17.1.0` ផ្ដល់ API version `2026-11-18.endive`។ SDK schema មាន Checkout `managed_payments.enabled=false` និង `allowed_payment_method_types=["card"]`។ PaymentIntent ប្រើ `payment_method_types=["card"]`។ លទ្ធផលពី Stripe account ពិតនៅ Sandbox នៅរង់ចាំ credentials។
- Webhook អាន raw body និងផ្ទៀងផ្ទាត់ `Stripe-Signature`។ Event ID មាន unique constraint។ Retries ទាញ state បច្ចុប្បន្នពី Stripe ដើម្បីដោះស្រាយ events មកខុសលំដាប់។ PostgreSQL rollback កើតឡើងជាមួយ event ពេល reconciliation បរាជ័យ។ [Webhooks](https://docs.stripe.com/webhooks) [Event types](https://docs.stripe.com/api/events/types)
- Admin Refund ប្រើ integer cents និង row lock ដើម្បីរក្សាទឹកប្រាក់ដែលបានស្នើ។ Pending refund រាប់ជាទឹកប្រាក់ដែលបានកក់។ Failed/canceled អាចទុកឱ្យសងម្ដងទៀត។ Refund history និង gross Sandbox volume ត្រូវបានបង្ហាញដាច់ពី real Bakong USD/KHR និង mock volume។ [Refunds](https://docs.stripe.com/refunds)

## API

| Endpoint | គោលបំណង |
|---|---|
| `GET /health/stripe?probe=true` | List PaymentIntents read-only ក្នុង Sandbox និងរាយឈ្មោះ configuration ដែលខ្វះ |
| `POST /api/v1/orders/{id}/payments/stripe` | `{"flow":"checkout"}` ឬ `{"flow":"elements","save_card":false}` |
| `GET /api/v1/orders/{id}/payments/stripe` | State របស់ guest ដែលជាម្ចាស់ order |
| `POST /api/v1/orders/{id}/payments/stripe/verify` | Server-side reconciliation |
| `POST /api/v1/orders/{id}/payments/stripe/cancel` | Cancel Intent ដែលមានសិទ្ធិ |
| `GET/POST/PATCH /api/v1/stripe/customer` | Retrieve/create/update Customer ក្នុង session |
| `GET /api/v1/stripe/customer/payment-methods` | List test card brand និង last4 |
| `DELETE /api/v1/stripe/customer/payment-methods/{method_id}` | ដក test method ដែលជាកម្មសិទ្ធិរបស់ Customer |
| `GET /api/v1/stripe/payments` | ប្រវត្តិ Sandbox របស់ session |
| `POST /webhooks/stripe` | Signed events ពី Stripe |
| `GET /api/v1/admin/stripe/payments` | Admin filters និង Stripe volume |
| `GET/POST /api/v1/admin/payments/{id}/refunds` | Admin history ឬបង្កើត Refund ដោយ UUID និង `amount_minor` |

## Security និង troubleshooting

- ដាក់ test secret និង signing secret ក្នុង Backend `.env`។ Frontend ទទួលតែ `pk_test_`។ ប្រើ HTTPS និង secure cookies លើ deployment។ Checkout redirect ប្រើ `STRIPE_APP_ORIGIN` ដែលបានកំណត់។
- Stripe.js ប្រមូល card data ក្នុង Stripe iframe។ Database រក្សាទុកតែ provider IDs និង card brand/last4។ Client secret ផ្ដល់ដល់ owner នៅពេលបន្ត Elements ក្នុង memory ហើយ response មាន `Cache-Control: no-store`។
- `stripe_sandbox_configuration_required` ត្រូវពិនិត្យ test key និង `STRIPE_MODE=sandbox`។ `stripe_authentication_unavailable` ត្រូវពិនិត្យ key permissions ក្នុង Sandbox ត្រឹមត្រូវ។ `stripe_rate_limited` សូមគោរព `Retry-After`។
- Signature HTTP 400 ត្រូវពិនិត្យ signing secret ពី listener ត្រឹមត្រូវ និងរក្សា raw body។ Webhook HTTP 503 អាចឱ្យ Stripe retry ពេល provider ឬ database មិនទាន់រួចរាល់។
- ពេលចម្លើយ Refund មិនច្បាស់ ប្រើ request UUID ដដែល និង amount ដដែល។ បើ reservation ផុត retry window សូម reconcile ក្នុង Dashboard ជាមុន។
