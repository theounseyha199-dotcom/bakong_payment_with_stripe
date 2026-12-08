# Final Presentation · Coffee Shop KHQR

## Section 1 · Payment Gateway Fundamentals

1. **What is a Payment Gateway?** Gateway ភ្ជាប់ merchant checkout ជាមួយ payment provider។ ពន្យល់ customer, merchant, processor, network, issuer និង acquirer ដោយប្រើឧទាហរណ៍ហាងកាហ្វេ។ [Gateway overview](https://stripe.com/resources/more/payment-gateways-101)
2. **Payment Flow & Transaction Lifecycle**។ ចាប់ពី create order រហូតដល់ confirmation។ ក្នុង card flow issuer អាច authorize ហើយ merchant capture ក្រោយមក។ KHQR demo ប្រើ account transfer និង merchant-side verification។ [Card Authorization](https://docs.stripe.com/payments/place-a-hold-on-a-payment-method)
3. **Payment Gateway Architecture**។ បង្ហាញ Next.js, FastAPI, PostgreSQL, Bakong និង banking app ទាំងក្នុង architecture និង sequence diagram។ [Diagram](architecture.md)
4. **Payment Methods**។ ប្រៀបធៀប Credit Card, Debit Card, Wallet, Bank Transfer, QR, KHQR និង Account-to-Account។ USD និង KHR ជារូបិយប័ណ្ណសម្រាប់ KHQR demo។ [Payment Methods](01-payment-gateway-fundamentals.md)

## Section 2 · Bakong Integration

5. **Bakong Payment System Overview**។ Bakong ជា NBC infrastructure ដែលភ្ជាប់ participating institutions សម្រាប់ផ្ទេរប្រាក់។ [NBC Bakong](https://bakong.nbc.gov.kh/en/)
6. **KHQR Payment**។ ប្រៀបធៀប Static និង Dynamic ព្រមទាំង Individual និង Merchant profiles។ Demo ប្រើ Individual Dynamic QR សម្រាប់ order នីមួយៗ។ [NBC KHQR Guideline](https://bakong.nbc.gov.kh/download/KHQR/integration/KHQR%20Content%20Guideline%20v.1.3.pdf)
7. **Bakong API Integration**។ បង្ហាញ documented MD5 lookup និង account lookup។ Backend រក្សា Bearer Token និងគ្រប់គ្រង timeout, errors និង cooldown។ [NBC Open API](https://bakong.nbc.gov.kh/download/KHQR/integration/Bakong%20Open%20API%20Document.pdf)
8. **Generate KHQR**។ Encode TLV, បន្ថែម CRC16 និងរក្សា exact payload។ គណនា MD5 សម្រាប់ lookup រួច render PNG។ [KHQR flow](architecture.md)
9. **Payment Status Verification**។ Polling និង Verify button ផ្ញើ payment ID។ Backend អាន MD5 ពី DB។ Lookup ដែលមិនទាន់ឃើញ transaction ស្ថិតក្នុង PENDING ក្នុង payment window។ [Verification](06-payment-status-verification.md)
10. **Transaction Validation**។ Validate receiver, amount, currency, hash និង window មុន atomically commit PAID។ បង្ហាញ wrong currency និង duplicate protection។ [Validation](07-transaction-validation.md)

## Section 3 · Practical Implementation

បើក services រួចបង្ហាញ USD order និង KHR order ដាច់ដោយឡែក។ បង្ហាញ KHQR, MD5 lookup, pending, verified result, Admin Dashboard និង DB records។ បើ NBC connectivity ឬ provider minimum amount រារាំង real demo សូមប្រើ Mock mode និងបង្ហាញស្លាក MOCK PAYMENT។ [Demo និង Khmer voice-over តាមជំហាន](final-demo-guide.md)

## សេចក្តីសន្និដ្ឋាន

គម្រោងបង្ហាញរបៀបរក្សា order amount នៅ backend និងគ្រប់គ្រង verification ដោយប្រើ provider response និង database constraints។ Local និង mock checks អាចបង្ហាញ architecture, correctness និង duplicate protection។ ការទូទាត់ពិតត្រូវមានការបញ្ជាក់ដោយ customer និងលទ្ធផលពី NBC។ [Final Test Report](final-test-report.md)
