# ៥. Generate KHQR

`POST /api/v1/orders/{id}/payments/khqr` ប្រើ order total និង currency ពី Database។ ឧទាហរណ៍ Iced Latte quantity 1 ទទួល USD 5.00។ Backend lock order, ប្រើ payment ដែលនៅ active សម្រាប់ request ដដែល ឬបង្កើត attempt ថ្មីក្រោយ expiration។ Bill Number មកពី UUID-derived reference របស់ attempt។ KHQRService encode TLV និង expiration, គណនា CRC រួច MD5 និងរក្សាទុក exact payload។ `GET /api/v1/payments/{id}/qr` បម្លែង payload ទៅ PNG តាម qrcode និង PyPNG ខណៈ attempt នៅ active។ [NBC SDK Spec](https://bakong.nbc.gov.kh/en/download/KHQR/integration/KHQR%20SDK%20Document.pdf) · [EMVCo MPM](https://www.emvco.com/emv-technologies/qr-codes/)

Encoder ជា Python implementation ក្នុង project។ វាប្រើ ASCII merchant fields ដើម្បីរក្សា TLV length និងផ្ដោតលើ Individual និង Merchant Dynamic profiles។ `qrcode` គ្រាន់តែ render PNG។ មិនជ្រើស third-party KHQR SDK ដូច្នេះ project មិនពឹងលើការថែទាំ SDK ក្រៅផ្លូវការ។ ប្រៀបធៀប payload ជាមួយ official SDK ដោយ decode receiver, amount, currency, bill, time tags និង CRC មុនប្រើជាមួយ app ដែលបានអនុញ្ញាត។

Response លម្អិតរកបានក្នុង Swagger UI។ Fields រួមមាន `order_id`, `payment_id`, `payment_reference`, `amount`, `currency`, `qr_string`, `md5`, `qr_image_url`, `status`, `mode` និង `expires_at`។
