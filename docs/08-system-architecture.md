# ៨. System Architecture

ចាប់ផ្ដើមពី order ដែលគណនាតម្លៃលើ server ហើយបន្ថែម KHQR encoder ដែលអាចសាកល្បងដោយឯករាជ្យ។ បន្ទាប់មកបំបែក HTTP routers, schemas, business services និង repositories។ ការបែងចែកនេះអនុញ្ញាតឱ្យ mock transport អនុវត្ត provider response schema ដូច real client។ ឧទាហរណ៍ test ប្ដូរ transport ប៉ុន្តែនៅតែប្រើ verification logic ដដែល។ [FastAPI Dependencies](https://fastapi.tiangolo.com/tutorial/dependencies/) · [NBC QR Integration](https://bakong.nbc.gov.kh/download/QR%20Payment%20Integration.pdf)

```mermaid
flowchart LR
    U[Browser] --> R[FastAPI routers and schemas]
    R --> S[Order and Payment services]
    S --> Q[KHQR encoder and PNG]
    S --> D[Repositories and models] --> P[(PostgreSQL)]
    S --> V[Transaction validator]
    S --> H[HTTPX BakongClient]
    H --> M[MockTransport]
    H --> B[Bakong Open API]
```

ប្រើ HTTPS និង `SECURE_COOKIES=true` ក្នុង deployment។ Browser order access ប្រើ random HttpOnly SameSite Strict cookie ហើយ DB រក្សា digest។ History ប្រើ independent admin Bearer secret។ ពេល deploy public ត្រូវបន្ថែម user identity lifecycle, reverse-proxy rate limits សម្រាប់ checkout, access audit, log retention, backup និង centralized provider throttling។ Restrict Swagger UI ប្រសិនបើ deployment ត្រូវការការគ្រប់គ្រងលើ API discovery។ គម្រោងនេះប្រើ hardcoded development credentials សម្រាប់ PostgreSQL ក្នុង local Compose។ ផ្លាស់ប្តូរវា និង secret management មុន deployment។

ការធ្វើបច្ចុប្បន្នភាព dependency ត្រូវពិនិត្យ release notes បង្កើត isolated venv និងដំណើរការ tests ព្រមទាំង security audit មុន deploy។ Pin versions ជួយធ្វើ demo ឡើងវិញ។ សូមប្រើ Python 3.12 សម្រាប់ pins ទាំងនេះ។

## លំហូរ KHQR និង Verification សម្រាប់ USD និង KHR

```mermaid
flowchart TD
    A[Select USD or KHR] --> B[Backend loads matching product price]
    B --> C[Persist order and price snapshot]
    C --> D[Encode Individual Dynamic TLV with 840 or 116]
    D --> E[Append CRC16]
    E --> F[Hash exact completed payload with MD5]
    F --> G[Persist attempt and render PNG]
    G --> H[Customer uses banking app]
    H --> I[Backend posts stored MD5 to Bakong]
    I -->|Not found| J[PENDING within payment window]
    I -->|API error| K[Return verification error]
    I -->|Successful transaction| L[Validate hash receiver amount currency and window]
    L -->|Mismatch or duplicate| M[REVIEW_REQUIRED]
    L -->|Valid and unique| N[Atomically persist transaction and PAID states]
```

| រូបិយប័ណ្ណ | Catalog amount | KHQR currency code | Amount tag |
|---|---:|---:|---|
| USD | $0.01 | 840 | `54040.01` |
| KHR | ៛100 | 116 | `5403100` |

តម្លៃកំណត់ដោយឡែក។ ការប្ដូររូបិយប័ណ្ណត្រូវត្រឡប់ទៅ catalog ហើយបង្កើត order ថ្មី។ Invalid ឬ malformed provider response មិនផ្តល់ evidence គ្រប់គ្រាន់សម្រាប់ fulfillment។ Backend ត្រឡប់ verification error ហើយទុក financial state ដដែល។
