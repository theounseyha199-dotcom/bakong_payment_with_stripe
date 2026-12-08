# ៣. KHQR Payment

KHQR ជា QR standard សម្រាប់អន្តរប្រតិបត្តិការទូទាត់នៅកម្ពុជា ផ្អែកលើ EMVCo Merchant-Presented QR។ Customer scan ដើម្បីអាន receiver និងព័ត៌មាន invoice ហើយ authenticate និងបញ្ជាក់ transfer ក្នុង app។ ឧទាហរណ៍ Dynamic KHQR សម្រាប់ Iced Latte កំណត់ USD 5.00 និង bill ផ្ទាល់ខ្លួន។ [NBC Content Guideline](https://bakong.nbc.gov.kh/download/KHQR/integration/KHQR%20Content%20Guideline%20v.1.3.pdf) · [EMVCo](https://www.emvco.com/emv-technologies/qr-codes/)

| លក្ខណៈ | Static | Dynamic |
|---|---|---|
| Initiation tag `01` | `11` | `12` |
| ប្រើប្រាស់ | QR ដាក់នៅ counter សម្រាប់ប្រើឡើងវិញ | សម្រាប់ payment attempt ជាក់លាក់ |
| Amount | ជាទូទៅ customer បញ្ចូល | Backend ដាក់ order total |
| Reference និង expiration | ទូទៅមាន receiver ដដែល | Bill Number និង expiration ពី server |

Individual KHQR ប្រើ Merchant Account Information tag `29` ដែលមាន Bakong Account ID។ Merchant KHQR ប្រើ tag `30` សម្រាប់ merchant profile ដែលមាន Merchant ID និង Acquiring Bank។ Merchant name និង city នៅ tag `59` និង `60`។ Amount នៅ `54` និង currency នៅ `53` ដែល USD ប្រើ `840` និង KHR ប្រើ `116`។ Demo អនុញ្ញាត USD ត្រឹម cents និង KHR ជាចំនួនរៀលគត់។ Additional Data tag `62` ផ្ទុក Bill Number `01`, Store Label `03` និង Terminal Label `07`។ Timestamp template `99` ផ្ទុក creation និង expiration ជា epoch milliseconds។ ត្រូវផ្ទៀងផ្ទាត់ការគាំទ្រ expiration ក្នុង app ដែលប្រើប្រាស់។ [NBC KHQR SDK Document](https://bakong.nbc.gov.kh/en/download/KHQR/integration/KHQR%20SDK%20Document.pdf)

TLV គឺ Tag-Length-Value។ ឧទាហរណ៍ `5303840` សម្គាល់ tag `53`, length `03`, value `840`។ CRC16-CCITT គណនាលើ payload រួមទាំង `6304` ដើម្បីរកកំហុសរបស់ payload។ CRC អាចគណនាឡើងវិញដោយអ្នកណាក៏បាន ដូច្នេះវាគ្មានតួនាទីជាភស្តុតាងនៃការ transfer។ MD5 គណនាលើ exact payload រួមទាំង CRC សម្រាប់ transaction lookup។ វាគ្មានតួនាទីជា digital signature។ ពេល QR ត្រូវបានបង្កើត ឬ validate បាន Order នៅតែ `PENDING` រហូតដល់ server ផ្ទៀងផ្ទាត់ transaction ពី trusted API។ [NBC SDK](https://bakong.nbc.gov.kh/en/download/KHQR/integration/KHQR%20SDK%20Document.pdf) · [NBC Open API](https://bakong.nbc.gov.kh/download/KHQR/integration/Bakong%20Open%20API%20Document.pdf)
