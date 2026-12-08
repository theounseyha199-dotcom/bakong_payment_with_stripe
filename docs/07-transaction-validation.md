# ៧. Transaction Validation

Validation ពិនិត្យ provider success envelope, transaction existence, hash ជា 64 hex, receiver ត្រូវនឹង account snapshot, amount ត្រូវនឹង Decimal ក្នុង order, currency ត្រូវគ្នា និង order នៅមានសិទ្ធិទទួលប្រាក់។ Backend សម្គាល់ duplicate normalized hash ដោយ database unique constraint រួច update order និង payment ក្នុង transaction តែមួយ។ ឧទាហរណ៍ USD 4.99 ឬ USD 5.01 សម្រាប់ order USD 5.00 ទៅ `REVIEW_REQUIRED`។ [NBC MD5 Response Contract](https://bakong.nbc.gov.kh/download/KHQR/integration/Bakong%20Open%20API%20Document.pdf)

Public MD5 schema គ្មាន structured Bill Number ឬ transaction timestamp។ Exact MD5 ជា correlation key។ Optional description មិនត្រូវប្រើជំនួស bill។ Demo ប្រើ first server observation និងទាមទារ observation ក្នុង `[created_at, expires_at)`។ `paid_at` រក្សា server observation time និង `transaction_timestamp` ទុកទំនេរ។ ប្រាក់ដែលបានផ្ទេរមុន deadline ប៉ុន្តែ server ឃើញក្រោយ deadline ក៏ត្រូវពិនិត្យដោយដៃ។

Review ត្រូវប្រើ authorized history និង bank statement ដើម្បីផ្ទៀងផ្ទាត់ amount, currency, transaction hash និងលទ្ធផលចុងក្រោយ។ កុំបំពេញ order ដោយផ្អែកលើ screenshot។ កុំ auto-refund។ Duplicate hash មាន audit record ដើម ហើយ attempt ដែលប៉ះទង្គិចទទួល `duplicate_transaction`។ Sender ID និង provider raw payload មិនត្រូវរក្សាទុកក្នុង demo។
