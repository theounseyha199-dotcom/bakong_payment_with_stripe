# Final System Architecture

```mermaid
flowchart LR
    U[Customer browser] --> N[Next.js :3000]
    A[Admin browser] --> N
    N -->|Same origin proxy and owner cookie| F[FastAPI :8001]
    N -->|Authorized server request| F
    F --> D[(PostgreSQL :55432)]
    F -->|Read-only account and MD5 lookup| B[Bakong Open API]
    F -->|Test-only Checkout, Intents and Refunds| S[Stripe Sandbox]
    S -->|Signed Webhooks| F
    U -->|Stripe-hosted checkout or Stripe.js| S
    U --> M[Banking app]
    M -->|Customer confirms manually| B
```

```mermaid
sequenceDiagram
    participant C as Customer
    participant N as Next.js
    participant F as FastAPI
    participant D as PostgreSQL
    participant B as Bakong
    C->>N: Select USD 0.01 or KHR 100
    N->>F: Create order with product ID and quantity
    F->>D: Persist verified catalog price and owner digest
    N->>F: Generate Dynamic KHQR
    F->>D: Save exact payload and MD5
    N->>F: Retrieve owned PNG
    C->>B: Review and confirm in banking app
    N->>F: Verify owned payment ID
    F->>B: Read-only lookup by stored MD5
    B-->>F: Lookup result
    F->>D: Validate and atomically commit payment state
    F-->>N: Return verified status
```

```mermaid
flowchart TD
    A[Read order amount and currency] --> B[Encode Individual TLV 29 with 840 or 116]
    B --> C[Append CRC16]
    C --> D[Compute MD5 over complete payload]
    D --> E[Persist unique reference payload MD5 and expiration]
    E --> F[Render PNG and display PENDING]
    F --> G[Verify through NBC lookup]
    G -->|Missing transaction| H[PENDING within window]
    G -->|Unavailable or malformed| I[Verification error]
    G -->|Success envelope| J[Validate hash receiver currency amount and window]
    J -->|Mismatch or duplicate| K[REVIEW_REQUIRED]
    J -->|Valid and unique| L[Atomic PAID update and audit record]
```

```mermaid
erDiagram
    PRODUCTS ||--o{ ORDER_ITEMS : priced_as
    ORDERS ||--|{ ORDER_ITEMS : contains
    ORDERS ||--o{ PAYMENTS : attempts
    PAYMENTS ||--o{ TRANSACTION_RECORDS : audits
    ORDERS {
        string id PK
        string owner_digest
        numeric total_amount
        string status
    }
    PAYMENTS {
        string id PK
        string order_id FK
        string payment_reference UK
        string qr_md5 UK
        string provider_transaction_hash UK
        datetime expires_at
    }
    TRANSACTION_RECORDS {
        int id PK
        string payment_id FK
        string transaction_hash UK
        string validation_status
    }
```

Backend គណនាតម្លៃពី catalog ដោយ Decimal។ Order ownership ផ្អែកលើ HttpOnly checkout cookie។ Admin UI ផ្ទៀងផ្ទាត់ signed session ហើយប្រើ Bearer Token នៅ server សម្រាប់ privileged API។ USD និង KHR revenue រាប់តែ real PAID attempts ដាច់ដោយឡែក។ ក្នុង production deployment ប្រើ HTTPS និង Secure cookies ហើយរក្សា API tokens, admin password និង database credentials ក្នុង server environment។

NBC published response គ្មាន transaction timestamp ដែលអាចប្រើសម្រាប់ payment window។ Backend ប្រើ first observation ហើយបញ្ជូន late observations សម្រាប់ពិនិត្យដោយដៃ។ [NBC Open API](https://bakong.nbc.gov.kh/download/KHQR/integration/Bakong%20Open%20API%20Document.pdf#page=14) · [ERD លម្អិត](09-database-design.md)

## Stripe Checkout Session

```mermaid
sequenceDiagram
    participant C as Next.js customer
    participant A as FastAPI
    participant S as Stripe Sandbox
    participant D as PostgreSQL
    C->>A: Start hosted Checkout for owner order
    A->>D: Reserve one sandbox attempt
    A->>S: Create Session with trusted amount and metadata
    S-->>C: Hosted card checkout using Session URL
    C->>A: Verify saved order after return
    A->>S: Retrieve Session and expanded PaymentIntent
    A->>D: Commit PAID after validated capture
```

## Stripe PaymentIntent and Elements

```mermaid
sequenceDiagram
    participant C as Customer
    participant A as FastAPI
    participant S as Stripe.js and Stripe Sandbox
    C->>A: Start Elements order
    A->>S: Create PaymentIntent using 100 cents USD
    A-->>C: Owner-only client secret
    C->>S: Confirm card via Payment Element and 3DS when required
    C->>A: Verify payment status
    A->>S: Retrieve authoritative Intent and Charge
    A-->>C: Verified state and receipt
```

## Signed webhooks

```mermaid
sequenceDiagram
    participant S as Stripe
    participant A as FastAPI
    participant D as PostgreSQL
    S->>A: Raw event and Stripe-Signature
    A->>A: Verify signature and sandbox mode
    A->>D: Claim unique event ID within transaction
    A->>S: Retrieve latest payment or refund
    alt Valid reconciliation
        A->>D: Commit event and business state
        A-->>S: HTTP 200
    else Transient verification error
        A->>D: Roll back event and business state
        A-->>S: Error response and retry possible
    end
```

## Stripe Refund

```mermaid
sequenceDiagram
    participant U as Authorized Admin
    participant A as FastAPI
    participant D as PostgreSQL
    participant S as Stripe Sandbox
    U->>A: Refund amount and request UUID
    A->>D: Lock payment and reserve available amount
    A->>S: Create refund with idempotency key
    S-->>A: Refund state or signed follow-up event
    A->>D: Persist confirmed refund without changing original amount
    A-->>U: Refund status and remaining amount
```
