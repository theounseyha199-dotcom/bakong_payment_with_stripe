# ៦. Payment Status Verification

`GET /api/v1/payments/{id}` អាន status។ `POST /api/v1/payments/{id}/verify` អាន stored MD5 ហើយ backend ហៅ provider។ Browser polling ចាប់ផ្តើមតាម `VERIFY_INTERVAL`, បញ្ឈប់នៅ `POLL_SECONDS` ឬ QR deadline និងប្រើ exponential backoff លើ error។ Per-payment cooldown រក្សាទុកក្នុង DB។ Real lookup មាន limiter ក្នុង process ដូច្នេះ demo ប្រើ worker មួយ។ Multi-worker deployment ត្រូវមាន shared limiter។ Manual verification អាចពិនិត្យ late payment។ បើ browser ត្រូវបានបិទ ត្រូវបើកវាវិញ ឬប្រើ authorized reconciliation flow។ Project ប្រើ server-side lookup ព្រោះពុំមាន webhook contract ដែលបានផ្ទៀងផ្ទាត់សម្រាប់គណនីនេះ។ [NBC QR Payment Integration](https://bakong.nbc.gov.kh/download/QR%20Payment%20Integration.pdf)

| ករណី | HTTP | Response ខ្លី |
|---|---:|---|
| Pending | 200 | `{"status":"PENDING"}` |
| Paid | 200 | `{"status":"PAID"}` |
| Mismatch | 200 | `{"status":"REVIEW_REQUIRED","review_reason":"wrong_amount"}` |
| Timeout | 504 | `{"detail":"provider_timeout"}` |
| Expired token ឬ access error | 502 | `{"detail":"provider_authentication"}` |
| Rate limit | 429 | `{"detail":"provider_rate_limit"}` ជាមួយ Retry-After |
| Malformed response | 502 | `{"detail":"malformed_provider_response"}` |

`EXPIRED` សម្គាល់ checkout window ផុតកំណត់។ `CANCELED` រក្សាទុកក្នុង application status model សម្រាប់ workflow នាពេលក្រោយ។ API នេះគ្មាន endpoint សម្រាប់ cancel ឬ refund។ API errors មិនប្ដូរ financial state។ ឧទាហរណ៍ timeout ក្នុង Mock demo ត្រឡប់ 504 ហើយ payment នៅ `PENDING` ក្នុង payment window។
