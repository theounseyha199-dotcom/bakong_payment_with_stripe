# Final QA Test Report

| ការត្រួតពិនិត្យ | លទ្ធផល | ភស្តុតាង និងដែនកំណត់ |
|---|---|---|
| Backend Pytest | 63 passed | ASGI + SQLite fixtures និង mocked HTTPX រួមទាំង checkout ownership, admin authorization, CORS, USD/KHR validation, concurrent retry និង payment reference។ ប្រើ temporary event-loop wakeup ក្នុង sandbox។ |
| Next.js tests | 5 passed | Exact money formatting, successful validation flag, polling cutoff, signed admin session និង API request body/cooldown។ |
| Legacy frontend tests | 1 passed | ការជ្រើសរូបិយប័ណ្ណ និងការផ្ញើ order request។ |
| TypeScript និង production build | Passed | App Router build មានទំព័រទាំងប្រាំបី។ |
| Browser desktop/mobile | រង់ចាំ local run | Next.js build ជោគជ័យ ប៉ុន្តែ `next start` ត្រឡប់ `listen EPERM` លើ port 3000។ Source review បានពិនិត្យ navigation, keyboard skip link, layout និង QR sizing។ Browser console និង live rendering នៅរង់ចាំ។ |
| Migration និង catalog | Passed ក្នុង PostgreSQL បណ្ដោះអាសន្ន | Alembic SQL បានឡើងដល់ 0004 ក្នុង single-user mode។ Active catalog row មួយសម្រាប់ USD 0.01 និងមួយសម្រាប់ KHR 100។ ការអាន database coffee_real តាម Docker ត្រូវរារាំងដោយ socket permissions។ |
| USD 0.01 preparation | Local check passed | បង្កើត isolated order និង payment ជាមួយ real configuration។ Code 840, receiver, CRC16, exact MD5 និង PNG ត្រូវគ្នា។ Attempt ចាប់ផ្ដើម PENDING។ |
| KHR 100 preparation | Local check passed | បង្កើត isolated order ផ្សេង។ Code 116 និង MD5 ថ្មី ត្រូវគ្នាជាមួយ payload។ Attempt ចាប់ផ្ដើម PENDING។ |
| Authenticated NBC account និង MD5 lookup | Blocked | Account check និងការផ្ទៀងផ្ទាត់ attempt USD/KHR ត្រឡប់ `provider_connection`។ API error មិនប្ដូរ attempt ទៅ PAID។ |
| USD និង KHR real payments | នៅរង់ចាំ | គ្មាន real transfer និងគ្មាន provider-confirmed transaction ឬ real paid DB record ដែលបានផ្ទៀងផ្ទាត់ក្នុង QA នេះ។ |
| Security | Local checks passed | CORS allowlist, owner cookie, admin token requirement, signed admin cookie, post-verification success gate, duplicate prevention និង real-only revenue totals។ |

## បញ្ហាដែលកែ

Admin transaction table ខ្វះ payment reference។ Backend admin response ឥឡូវផ្ដល់ reference ពី stored payment record ហើយ Next.js បង្ហាញវាជាមួយ ID និង hash។ បន្ថែម keyboard skip link និងកំណត់ QR sizing សម្រាប់ viewport តូច។

## ចំណុចពិនិត្យពី browser នៅ Arch Linux

បើក viewport desktop និង mobile។ ប្រើ keyboard ដើម្បីផ្ដោត skip link ហើយដោះស្រាយ flow ទាំងពីរពី Catalog ដល់ Success។ ពិនិត្យ DevTools Console និង Network សម្រាប់ failed requests, QR image និង CORS។ បើក private window និងពិនិត្យថា Admin បង្ហាញ login ហើយ customer history ចាស់មិនអាចអានបាន។ ប្រើ Account ID និង provider environment ដែលបានអនុញ្ញាត។ ពិនិត្យ minimum amount មុនបញ្ជាក់ក្នុង banking app។ [Exact local commands និង Demo](final-demo-guide.md)
