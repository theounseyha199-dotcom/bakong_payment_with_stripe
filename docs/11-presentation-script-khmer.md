# ១១. Presentation Slides និង Khmer Voice-over

| Slide | អត្ថបទលើ Slide | Khmer Voice-over |
|---|---|---|
| 1. What is a Payment Gateway? | Merchant · Customer · Gateway · Processor · Network | «នៅ Coffee Shop អតិថិជនទិញ Iced Latte។ Gateway ភ្ជាប់ checkout ទៅ provider។ Processor ផ្ញើ transaction ហើយ network route ទៅ issuer និង acquirer»។ |
| 2. Payment Flow & Transaction Lifecycle | Create → Initiate → Authenticate → Process → Confirm → Settle · Refund/Failure | «Card មាន authorization និង capture តាម provider។ ក្នុង KHQR អតិថិជនបញ្ជាក់ account transfer ក្នុង app ហើយ backend ផ្ទៀងផ្ទាត់។ Refund ត្រូវដោះស្រាយជាដំណើរការដាច់ដោយឡែក»។ |
| 3. Payment Gateway Architecture | Browser → Backend → PostgreSQL · Backend → Provider | «Backend គណនាតម្លៃ ហើយ verification service ត្រួតពិនិត្យការផ្ទេរមុនប្តូរ order។ សូមមើល diagram និង sequence នៅក្នុងឯកសារ 01»។ |
| 4. Payment Methods | Credit · Debit · Wallet · Transfer · QR · KHQR · A2A | «វិធីទាំងនេះខុសគ្នាតាមអ្នកកាន់ប្រាក់ security និងការបញ្ជាក់។ QR ផ្ដល់ព័ត៌មានសម្រាប់ចាប់ផ្តើម។ Account-to-Account ពិពណ៌នារបៀបប្រាក់ផ្ទេរពីគណនីមួយទៅមួយ»។ |
| 5. Bakong Payment System Overview | NBC · Interoperability · Member institutions | «Bakong ជា payment infrastructure របស់ NBC។ Customer និងហាងអាចប្រើគ្រឹះស្ថានខុសគ្នា បើ app និង account គាំទ្រ»។ |
| 6. KHQR Payment | Static/Dynamic · Individual/Merchant · USD/KHR | «Dynamic QR សម្រាប់ order ជាក់លាក់។ Individual ប្រើ tag 29។ Merchant profile ប្រើ tag 30 និងព័ត៌មានពី acquirer»។ |
| 7. Bakong API Integration | SIT/Production · Bearer Token · HTTPX | «Token រក្សានៅ server។ Demo ប្រើ MockTransport ជាលំនាំដើម។ Real mode ត្រូវការសិទ្ធិ និង official URL»។ |
| 8. Generate KHQR | TLV → CRC16 → MD5 → PNG | «ខ្ញុំជ្រើស Iced Latte USD 5.00។ Backend បង្កើត QR ដែលមាន bill និង deadline។ CRC ពិនិត្យ payload integrity ហើយ MD5 សម្រាប់ lookup»។ |
| 9. Payment Status Verification | Pending → Verify → Paid ឬ Review | «Browser ចាប់ផ្ដើម request តាម interval។ Backend ហៅ provider។ Timeout មានន័យថាការផ្ទៀងផ្ទាត់មានបញ្ហា ហើយយើងនៅតែមិនទាន់ដឹងលទ្ធផល»។ |
| 10. Transaction Validation | Receiver · Amount · Currency · Hash · Time · Duplicate | «Backend ពិនិត្យ fields ទាំងនេះ ហើយ commit order និង payment ជាមួយគ្នា។ ខ្ញុំនឹងបង្ហាញ mismatch និងការទប់ duplicate»។ |

Reference សម្រាប់ Slide 1–4 នៅ [ឯកសារ 01](01-payment-gateway-fundamentals.md)។ Slide 5–10 យោង [ឯកសារ 02–07 និង Official References](12-official-references.md)។

## សំណួរប្រឡង

- **ហេតុអ្វីកំណត់ amount នៅ backend?** ដើម្បីកុំឱ្យ browser កែតម្លៃពី USD 5 ទៅ USD 0.01។
- **CRC valid ប្រាប់អ្វី?** Payload ទាក់ទងនឹង checksum ដែលគណនាបាន។ ត្រូវធ្វើ server verification ដើម្បីដឹងថាមានប្រាក់ចូល។
- **MD5 និង transaction hash ខុសគ្នាយ៉ាងដូចម្ដេច?** MD5 derive ពី QR សម្រាប់ lookup។ Transaction hash មកពី provider និងសម្គាល់ transaction សម្រាប់ duplicate prevention។
- **Browser បិទពេលកំពុងបង់ តើមានអ្វីកើតឡើង?** Transfer អាចបន្តក្នុង bank app។ ត្រូវបើក checkout ឡើងវិញ ឬ reconcile ដោយមានសិទ្ធិ។
- **ហេតុអ្វី HTTP 200 មិនគ្រប់គ្រាន់?** HTTP 200 អាចមាន provider result ដែលរកមិនឃើញ ឬ transaction ដែល amount មិនត្រូវ។
- **តើផ្ទេរក្រោយ deadline ត្រូវធ្វើអ្វី?** រក្សាករណី review ពិនិត្យ bank records និងដោះស្រាយដោយដៃ។
- **ហេតុអ្វីបានជាត្រូវប្រើ unique constraint?** Concurrent requests អាចឆ្លងការត្រួតពិនិត្យក្នុង memory ដំណាលគ្នា។ Database ជាអ្នកអនុវត្ត uniqueness ពេល commit។

## Voice-over សម្រាប់ Live Demo

«ខ្ញុំជ្រើស Iced Latte តម្លៃ USD 5។ Backend យកតម្លៃពី catalog បង្កើត order ហើយ encode Dynamic KHQR។ វាគណនា MD5 ពី payload ទាំងមូល រួមទាំង CRC ហើយរក្សាទុកទាំងពីរក្នុង Database។ នៅលើ checkout ស្លាក MOCK PAYMENT បង្ហាញថានេះជាទិន្នន័យសាកល្បង។

ពេលចុច Verify, server ប្រើ MD5 សម្រាប់ lookup។ វាផ្ទៀងផ្ទាត់ receiver, amount, currency និង transaction hash។ Database ទប់ hash ស្ទួន និង update order ជាមួយ payment ក្នុង transaction តែមួយ។ ខ្ញុំអាចបង្ហាញ transaction history ដែលមាន mode សម្រាប់សម្គាល់លទ្ធផល។

សម្រាប់ authorized real environment ខ្ញុំផ្ទៀងផ្ទាត់ receiving account ជាមុន ហើយធ្វើ unpaid lookup។ បើ NBC រក transaction មិនឃើញ Order នៅ PENDING។ ការផ្ទេរប្រាក់កើតឡើងពេលអ្នកបង់បញ្ជាក់នៅក្នុង banking app»។

## Voice-over ខ្លីតាមជំហាន real demo

| ជំហាន | អត្ថបទនិយាយ |
|---|---|
| Start PostgreSQL និង FastAPI | «ខ្ញុំបើក PostgreSQL, activate virtual environment និង apply Alembic migration។ FastAPI បម្រើ frontend និង Swagger UI»។ |
| Account check | «Backend ប្រើ Bearer Token ពី local .env ដើម្បីពិនិត្យ receiving account តាម NBC»។ |
| USD order និង QR | «ខ្ញុំជ្រើស test item តម្លៃ USD 0.01។ Backend បង្កើត Individual KHQR និងគណនា MD5 ពី exact payload»។ |
| Verify USD មុនបង់ | «ខ្ញុំពិនិត្យទាំងមិនទាន់បង់។ បើ NBC រកមិនឃើញ transaction ស្ថានភាពនៅ PENDING»។ |
| Scan និងបង់ USD ដោយដៃ | «ខ្ញុំពិនិត្យគណនីទទួល និង USD 0.01 ក្នុង banking app មុនចុចបញ្ជាក់»។ |
| Verify USD ក្រោយបង់ | «Backend ប្រើ MD5 ដដែល ហើយផ្ទៀងផ្ទាត់ receiver, amount, currency និង hash មុន update ទៅ PAID»។ |
| KHR order និង QR | «ខ្ញុំត្រឡប់ទៅម៉ឺនុយ ហើយជ្រើស Pay ៛100 KHR។ Backend បង្កើត order, reference និង MD5 ថ្មីដែលខុសពី USD»។ |
| Verify KHR មុនបង់ | «ខ្ញុំចុច Verify ហើយ បើ provider រក transaction មិនឃើញ ស្ថានភាពនៅ PENDING»។ |
| Scan និងបង់ KHR ដោយដៃ | «ខ្ញុំពិនិត្យ receiver និង ៛100 ក្នុង banking app មុនបញ្ជាក់ការទូទាត់»។ |
| Verify KHR ក្រោយបង់ | «Backend ផ្ទៀងផ្ទាត់ថា transaction ប្រើ KHR និង amount 100។ USD transaction មិនអាចបង់ KHR order បាន»។ |
| Duplicate និង persistence | «ខ្ញុំ verify ម្ដងទៀត។ History ត្រូវបង្ហាញ transaction hash តែមួយ និង mode real»។ |

## Voice-over សម្រាប់ Next.js Checkout និង Admin

| ទំព័រ | អត្ថបទនិយាយ |
|---|---|
| Home និង Catalog | «Next.js បង្ហាញម៉ឺនុយ និងតម្លៃដែលបានមកពី FastAPI។ ខ្ញុំជ្រើស USD សម្រាប់ Test Payment $0.01»។ |
| Cart និង Checkout | «Browser ផ្ញើ product ID, quantity និង currency។ Backend គណនាតម្លៃឡើងវិញ ហើយរក្សាទុក order»។ |
| KHQR Payment | «Backend បង្កើត Dynamic KHQR និង MD5។ ទំព័រនេះបង្ហាញ receiver និង countdown។ Verify សួរ Bakong តាម Backend»។ |
| Success និង History | «ទំព័រ Success បើកបានក្រោយ Backend បញ្ជាក់ PAID និង transaction validation។ History ប្រើ session នៃការបញ្ជាទិញ»។ |
| KHR Demo | «ខ្ញុំជ្រើស KHR ៛100 ហើយបង្កើត order ថ្មី។ QR និង MD5 កំណត់តាម payment attempt ថ្មី»។ |
| Admin | «Admin Dashboard ត្រូវការ sign in។ ចំណូល USD និង KHR រក្សាដាច់ដោយឡែក ហើយរួមតែ real payments ដែលបានផ្ទៀងផ្ទាត់»។ |
