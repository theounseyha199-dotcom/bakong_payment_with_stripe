# ១. Payment Gateway Fundamentals

## Payment Gateway ជាអ្វី?

Payment Gateway ជា software interface សម្រាប់ merchant ទទួល payment request ពី checkout ហើយទទួលលទ្ធផលពី payment provider។ វាជួយ Coffee Shop ទទួលការទូទាត់ online កាត់បន្ថយការបញ្ចូលទិន្នន័យដដែលៗ និងភ្ជាប់ transaction ទៅ invoice។ ឧទាហរណ៍ អតិថិជនបង់ USD 5 សម្រាប់ Iced Latte។ Gateway បញ្ជូន request ដោយសុវត្ថិភាព ខណៈ Payment Processor គ្រប់គ្រងការបញ្ជូន transaction ទៅក្រុមហ៊ុននិងធនាគារពាក់ព័ន្ធ ហើយ Payment Network ផ្ដល់ច្បាប់ និងបណ្ដាញ routing។ Provider មួយអាចមានតួនាទីច្រើន។ [Stripe Payment Gateway](https://stripe.com/resources/more/payment-gateways-101)

| តួអង្គ | ឧទាហរណ៍ Coffee Shop |
|---|---|
| Merchant | ហាងដែលលក់កាហ្វេ និងទទួលប្រាក់ |
| Customer | អ្នកបញ្ជាទិញ និងយល់ព្រមទូទាត់ |
| Acquiring Bank | គ្រឹះស្ថានដែលទទួល card transaction សម្រាប់ហាង |
| Issuing Bank | គ្រឹះស្ថានដែលចេញ card និងសម្រេចចិត្ត authorization |

## Payment Flow និង Transaction Lifecycle

| ដំណាក់កាល | Card Payment | KHQR Account-to-Account |
|---|---|---|
| Order Creation | Backend បង្កើត order USD 5 | Backend បង្កើត order ដូចគ្នា |
| Payment Initiation | បង្កើត payment request និងបញ្ចូល card | បង្ហាញ Dynamic KHQR ហើយ customer scan |
| Customer Authentication | Issuer អាចប្រើ 3D Secure | Customer បញ្ជាក់តាម PIN ឬ biometric របស់ app តាមគ្រឹះស្ថាន |
| Payment Authorization | Issuer អនុម័ត ឬបដិសេធ ហើយអាច hold ប្រាក់ | Customer យល់ព្រមបញ្ជូនប្រាក់ក្នុង banking app |
| Payment Processing | Capture និង clearing តាម provider/network | Payment system ដំណើរការ account transfer |
| Transaction Confirmation | Backend ទទួលលទ្ធផលពី provider | Backend lookup MD5 និង validate transaction |
| Settlement | ទូទាត់រវាងគ្រឹះស្ថាន រួច merchant ទទួល payout តាមកិច្ចសន្យា | គ្រឹះស្ថានអនុវត្តការទូទាត់តាម Bakong និងលក្ខខណ្ឌគណនី |
| Refund | Merchant ស្នើ refund តាម provider | Merchant ពិនិត្យនិងដោះស្រាយតាមគ្រឹះស្ថានដោយឡែក |
| Payment Failure | Issuer decline ឬ processing error | Transfer អាចបរាជ័យ។ API timeout បញ្ជាក់តែបញ្ហា lookup |

ឧទាហរណ៍ Card អាច authorize ប្រាក់រួច capture ពេលហាងបំពេញ order។ ក្នុង KHQR demo អតិថិជនបញ្ជាក់ account transfer ហើយ backend ពិនិត្យលទ្ធផល។ [Stripe Authorization and Capture](https://docs.stripe.com/payments/place-a-hold-on-a-payment-method) · [NBC QR Payment Integration](https://bakong.nbc.gov.kh/download/QR%20Payment%20Integration.pdf)

```mermaid
flowchart LR
    A[Order PENDING] --> B[Customer initiates payment]
    B --> C[Provider processes payment]
    C --> D[Backend verifies]
    D -->|Valid| E[PAID]
    D -->|Mismatch| F[REVIEW_REQUIRED]
    D -->|No transaction by deadline| G[EXPIRED]
    D -->|API error| A
```

## Payment Gateway Architecture

Customer ប្រើ Frontend ដើម្បីជ្រើសផលិតផល។ Backend គណនាតម្លៃ និងរក្សា order ក្នុង Database។ ក្នុង Card flow Gateway ទទួល payment request ហើយ Network route ទៅ Financial Institutions។ ក្នុង KHQR flow banking app និង Bakong គ្រប់គ្រងការផ្ទេរ។ Payment Verification Service ក្នុង Backend ស្វែងរក transaction ហើយធ្វើ business validation។ ឧទាហរណ៍ Screenshot របស់ Iced Latte គ្មានសិទ្ធិប្តូរ order state។ [NBC QR Payment Integration](https://bakong.nbc.gov.kh/download/QR%20Payment%20Integration.pdf)

```mermaid
flowchart LR
    C[Customer] --> F[Frontend] --> B[Backend] --> D[(Database)]
    B --> V[Verification Service] --> K[Bakong Open API]
    C --> M[Banking app] --> I[Financial Institutions] --> N[Bakong payment network]
    B -. Card integration .-> G[Payment Gateway] --> P[Card network] --> I
```

```mermaid
sequenceDiagram
    participant C as Customer
    participant F as Frontend
    participant S as Backend
    participant D as Database
    participant B as Banking app and Bakong
    C->>F: Select Iced Latte
    F->>S: Create order and request KHQR
    S->>D: Record order and attempt
    S-->>F: Dynamic KHQR
    C->>B: Scan and authorize transfer
    F->>S: Verify payment
    S->>B: Lookup by MD5
    B-->>S: Transaction result
    S->>D: Validate and commit
    S-->>F: Payment status
```

## Payment Methods

| Method | Flow និង security | អត្ថប្រយោជន៍ និងដែនកំណត់ | ឧទាហរណ៍ |
|---|---|---|---|
| Credit Card | Issuer អនុម័តលើ credit line, អាចប្រើ 3DS | អាចទូទាត់មុនសងក្រោយ, chargeback និងថ្លៃ provider | កុម្ម៉ង់កាហ្វេ online |
| Debit Card | Card network route ទៅគណនីប្រាក់បញ្ញើ | ចំណាយពី balance, ត្រូវការប្រាក់គ្រប់គ្រាន់ | ទិញនៅ POS |
| Digital Wallet | Wallet authenticate និងប្រើ token ឬ balance | ចុចតិច, អាស្រ័យលើ support | បង់តាមទូរសព្ទ |
| Bank Transfer | Customer បញ្ជូនតាមលេខគណនី | សមស្រប invoice, reconciliation អាចត្រូវធ្វើដោយដៃ | បង់សម្រាប់ជប់លៀង |
| QR Payment | Scan ទិន្នន័យសម្រាប់ payment rail ដែលគាំទ្រ | ងាយបញ្ចូល receiver, ត្រូវពិនិត្យ QR substitution | Scan នៅ counter |
| KHQR Payment | Scan KHQR ក្នុង app សមាជិកដែលគាំទ្រ ហើយ approve | Interoperable, ត្រូវការ provider coverage និង verification | USD 5 Dynamic KHQR |
| Account-to-Account | Bank/payment system ផ្ទេរប្រាក់ដោយផ្ទាល់រវាងគណនី | អាចប្រើ QR ឬ account ID, refund អាស្រ័យលើ rail | បង់ invoice ទៅគណនីហាង |

QR ជា initiation interface។ Account-to-Account ជា funds movement។ KHQR អាចប្រើ interface និង rail ទាំងពីរ។ [EMVCo QR Codes](https://www.emvco.com/emv-technologies/qr-codes/) · [Stripe Payment Methods](https://docs.stripe.com/payments/payment-methods/overview)
