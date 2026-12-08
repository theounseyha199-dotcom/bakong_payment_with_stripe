# ៤. Bakong API Integration

## ប្រភព និង Access

NBC QR Payment Integration កំណត់ SIT `https://sit-api-bakong.nbc.org.kh` និង Production legacy origin `https://api-bakong.nbc.org.kh`។ Production portal បច្ចុប្បន្ននៅ `https://api-bakong.nbc.gov.kh`។ [NBC Bakong Open API portal](https://api-bakong.nbc.gov.kh/)  ត្រូវមាន Bakong account តាមធនាគារ និងការអនុញ្ញាតសម្រាប់ environment ដែលប្រើ។ នៅ portal សូមបញ្ចូល project name, organization និង email ដែលមានសិទ្ធិ រួចផ្ទៀងផ្ទាត់ email code។ តាមឯកសារ token ផុតកំណត់ក្នុង 90 ថ្ងៃ និងមាន email រំលឹក 3 ថ្ងៃមុន។ ប្រើ renew flow របស់ NBC ហើយប្តូរ secret នៅ server។ ស្ថានភាព portal, access scope, IP allowlist និង quota បច្ចុប្បន្នត្រូវបញ្ជាក់ជាមួយ NBC ឬ receiving institution។ Public docs ដែលបានពិនិត្យមិនបង្ហាញ numeric rate limit។ [NBC QR Integration, pp. 9–10](https://bakong.nbc.gov.kh/download/QR%20Payment%20Integration.pdf)

ដាក់ `BAKONG_MODE=real`, `BAKONG_API_BASE_URL`, `BAKONG_API_TOKEN`, `BAKONG_ACCOUNT_ID`, `BAKONG_MERCHANT_NAME` និង `BAKONG_MERCHANT_CITY` ក្នុង server environment។ ឈ្មោះទាំងនេះកំណត់ដោយ application។ កុំ paste token ទៅ browser, issue, terminal command history ឬ screenshot។ កំណត់ permissions `chmod 600 .env`។ បើ token លេចធ្លាយ សូម rotate តាម NBC។ ប្រើ database ដាច់ដោយឡែកសម្រាប់ mode នីមួយៗ។

## Contract

```http
POST /v1/check_transaction_by_md5
Authorization: Bearer <access_token>
Content-Type: application/json

{"md5":"<32 hex characters>"}
```

Response success មាន `responseCode: 0` និង `data` ដែលមាន `hash`, `fromAccountId`, `toAccountId`, `currency` និង `amount`។ `description` ជា optional។ Table សរសេរ amount ជា string ប៉ុន្តែ sample ប្រើ JSON number។ Client អានទាំងពីរជា Decimal។ `responseCode: 1`, `errorCode: 1` និង `data: null` មានន័យថារកមិនឃើញតាមឯកសារ Open API។ `errorCode: 3` ជា transaction failure ក្នុងឯកសារដូចគ្នា។ NBC ក៏ពិពណ៌នា `/v1/check_transaction_by_hash` និង `/v1/check_transaction_by_short_hash`។ គម្រោងប្រើ MD5 lookup ជា flow ចម្បង។ [NBC Open API, sections 5–7](https://bakong.nbc.gov.kh/download/KHQR/integration/Bakong%20Open%20API%20Document.pdf)

HTTPX ដាក់ timeout 2 វិនាទីសម្រាប់ connect និង 4 សម្រាប់ read/write/pool។ Read-only lookup អាច retry ម្តងលើ transport failure ឬ HTTP 5xx។ 401/403 ត្រូវពិនិត្យ token expiration, environment និង access។ HTTP status តែមួយគ្មានព័ត៌មានគ្រប់គ្រាន់សម្រាប់បែងចែក token invalid និង expired។ 429 រង់ចាំ Retry-After ជាវិនាទី ឬ 60 វិនាទីជាលំនាំដើម។ Log រក្សា HTTP status ដោយជៀសវាង credential និង body។ Backend អនុញ្ញាតតែ documented HTTPS origins ហើយ HTTPX បិទ redirects និង environment proxies។

`GET /health/bakong` បង្ហាញ configuration status ហើយ `connection_verified: false`។ ពុំមាន dedicated non-mutating health endpoint សម្រាប់ account នេះដែលបានបញ្ជាក់ក្នុងការស្រាវជ្រាវ។ ដើម្បីវាស់ connectivity ដោយគ្មានការផ្ទេរប្រាក់ សូមប្រើ real checkout verification លើ KHQR របស់អ្នកដែលមិនបានបង់ ហើយពិនិត្យលទ្ធផលតាមឯកសារ។ ការពិនិត្យ source contract បានធ្វើរួច។ Authenticated live response និង portal access នៅត្រូវការអ្នកមានសិទ្ធិ។

## ផ្ទៀងផ្ទាត់ receiving account ដោយគ្មាន transfer

ក្នុង Bakong ឬ banking app សូមចូលផ្នែក account information ឬសួរ receiving institution ដើម្បីយក **Bakong Account ID** ពេញលេញ ដែលរួមមាន suffix របស់គ្រឹះស្ថាន ដូចជា `user@bank`។ ដាក់តម្លៃនោះក្នុង `BAKONG_ACCOUNT_ID`។ កុំប្រើលេខទូរសព្ទ ឬលេខគណនីធនាគារជំនួស។ ផ្ទៀងផ្ទាត់ជាមួយធនាគារថាគណនីគាំទ្រ currency និង Individual ឬ Merchant profile ដែលអ្នកជ្រើស។

បើក `.env` ដោយ local editor ហើយកំណត់ `BAKONG_MODE=real`, `BAKONG_API_TOKEN`, `BAKONG_API_BASE_URL` និង merchant profile។ Settings អាន `.env` ពី project root។ `bakong_env` ជាឈ្មោះដែល application មិនអាន។ ប្រសិនបើវាមាន renewed token សូមប្តូរឈ្មោះ key នោះទៅ `BAKONG_API_TOKEN` ក្នុង local editor ហើយលុបបន្ទាត់ `BAKONG_API_TOKEN=` ទទេដែលស្ទួន។

```bash
chmod 600 .env
python -m scripts.check_bakong_account
```

Command ប្រើ `POST /v1/check_bakong_account` ជាមួយ `accountId` និង Bearer Token តាម NBC Open API ផ្នែក 8។ វាបង្ហាញតែលទ្ធផល account check។ Success បញ្ជាក់ថា NBC ឆ្លើយថាគណនីមាននៅ environment នោះ។ ដំណើរការ unpaid checkout lookup ដោយឡែក ដើម្បីពិនិត្យ MD5 endpoint។ [NBC Open API, section 8](https://bakong.nbc.gov.kh/download/KHQR/integration/Bakong%20Open%20API%20Document.pdf#page=23)
