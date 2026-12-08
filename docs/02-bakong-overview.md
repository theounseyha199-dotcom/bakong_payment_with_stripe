# ២. Bakong Payment System

Bakong ជា payment system និង payment infrastructure ក្រោមការគ្រប់គ្រងរបស់ National Bank of Cambodia (NBC)។ NBC ពិពណ៌នាវាជាសេវាផ្ទេរប្រាក់សម្រាប់អតិថិជនរបស់ធនាគារ គ្រឹះស្ថានហិរញ្ញវត្ថុ និង payment service providers។ Interoperability មានន័យថា customer និង merchant អាចនៅគ្រឹះស្ថានខុសគ្នា ហើយនៅតែទូទាត់តាម infrastructure រួម។ ឧទាហរណ៍ customer ប្រើ app សមាជិកដែលគាំទ្រ KHQR ដើម្បីបង់ USD 5 ទៅ Coffee Shop ដែលទទួលប្រាក់តាមគ្រឹះស្ថានផ្សេង។ ពិនិត្យ member list និង feature support មុន demo។ [NBC Bakong Overview](https://bakong.nbc.gov.kh/en/)

Bakong Account ID សម្គាល់គណនីក្នុងទម្រង់ដូចជា `yourname@bank`។ `classroom@demo` ជា mock identifier សម្រាប់មេរៀន។ Bakong Open API ផ្ដល់ endpoints សម្រាប់ integration ដូចជា transaction lookup។ Developer Token ជា Bearer credential ដែល backend ប្រើពេលហៅ endpoint។ KHQR ជា QR data standard ផ្អែកលើ EMVCo។ នៅពេលបង្ហាញ code, KHQR ផ្ទុក receiver, currency និង amount។ ពេល customer បញ្ជាក់នៅក្នុង app, Bakong និងគ្រឹះស្ថានដំណើរការផ្ទេរប្រាក់។ [NBC Open API](https://bakong.nbc.gov.kh/download/KHQR/integration/Bakong%20Open%20API%20Document.pdf)

| ប្រភេទ | តួនាទី |
|---|---|
| KHQR | ស្តង់ដារផ្ទុកព័ត៌មានសម្រាប់ initiate payment តាម QR |
| Bakong | Infrastructure សម្រាប់ account transfer និង interoperability |
| Traditional Payment Gateway | Merchant-facing interface ដែលទទួល និងបញ្ជូន payment request |
| Stripe | Commercial payment platform ដែលអាចផ្ដល់ checkout, processing និង payment methods ច្រើន |

Coffee Shop backend មានមុខងារដូច merchant checkout integration ដោយភ្ជាប់ KHQR និង Bakong verification។ [Stripe Payments](https://docs.stripe.com/payments) · [NBC Bakong](https://bakong.nbc.gov.kh/en/)

```mermaid
flowchart LR
    C[Customer] --> A[Supported banking app]
    A --> F[Participating payer institution]
    F --> B[Bakong payment infrastructure]
    B --> M[Receiving institution] --> S[Coffee Shop account]
    W[Coffee Shop backend] --> O[Bakong Open API] --> B
```

ក្នុង demo ដែលមានការអនុញ្ញាត បើក Bakong ឬ banking app ដែលគាំទ្រ KHQR Scan។ Scan code ពិនិត្យឈ្មោះអ្នកទទួល រូបិយប័ណ្ណ និងចំនួនទឹកប្រាក់ មុនបញ្ជាក់។ ប្រភេទគណនី app version និងការគាំទ្រ currency អាចខុសគ្នាតាមគ្រឹះស្ថាន។ [NBC QR Payment Integration](https://bakong.nbc.gov.kh/download/QR%20Payment%20Integration.pdf)
