# ៩. PostgreSQL និង Database Design

OrderItem រក្សា unit price snapshot ដើម្បីឲ្យ catalog update មិនប្ដូរ invoice ចាស់។ Payment រក្សា exact payload, MD5, expected amount និង provider environment។ TransactionRecord រក្សា minimal audit evidence។ ឧទាហរណ៍ Iced Latte USD 5.00 មាន snapshot 5.00 និង subtotal 5.00 ដើម្បីផ្ទៀងផ្ទាត់ទោះតម្លៃ catalog ឡើង។ [PostgreSQL Constraints](https://www.postgresql.org/docs/17/ddl-constraints.html) · [Alembic Tutorial](https://alembic.sqlalchemy.org/en/latest/tutorial.html)

```mermaid
erDiagram
    PRODUCTS ||--o{ ORDER_ITEMS : priced_as
    ORDERS ||--|{ ORDER_ITEMS : contains
    ORDERS ||--o{ PAYMENTS : attempts
    PAYMENTS ||--o{ TRANSACTION_RECORDS : audits
    PRODUCTS {
        int id PK
        numeric price
        string currency
    }
    ORDERS {
        string id PK
        string order_number UK
        numeric total_amount
        string status
    }
    ORDER_ITEMS {
        int id PK
        string order_id FK
        int product_id FK
        int quantity
        numeric unit_price
        numeric subtotal
    }
    PAYMENTS {
        string id PK
        string order_id FK
        string payment_reference UK
        string qr_md5 UK
        string provider_transaction_hash UK
        string status
        datetime expires_at
    }
    TRANSACTION_RECORDS {
        int id PK
        string payment_id FK
        string transaction_hash UK
        string validation_status
    }
```

PostgreSQL row lock លើ order serialize verification និង generation។ Unique partial indexes អនុញ្ញាត pending attempt មួយ និង paid attempt មួយក្នុង order មួយ។ Savepoint អាចរក្សា review state បើ transaction hash ដូចគ្នានៅ order ផ្សេង។ Backend មិន lock DB ពេលរង់ចាំ network។ ពេល response មកដល់ backend lock ម្ដងទៀត ហើយពិនិត្យ state ថ្មីមុន commit។ `alembic upgrade head` បង្កើត schema និង catalog។ `alembic downgrade base` លុប tables ដូច្នេះប្រើតែលើ disposable database។
