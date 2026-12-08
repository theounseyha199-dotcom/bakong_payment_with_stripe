import { paymentDate, type CustomerPayment } from "@/lib/customer-payment";
import { StatusBadge } from "@/components/shop-ui";
import { money } from "@/lib/payment";

export function CustomerPaymentDetails({ payment, receiverName }: {
  payment: CustomerPayment;
  receiverName?: string | null;
}) {
  const date = paymentDate(payment.paid_at);
  const details = [
    ["លេខបញ្ជាទិញ", payment.order_number],
    ["ផលិតផល", payment.product_names.join(" · ")],
    ["វិធីទូទាត់", "Bakong KHQR"],
    ["លេខយោងការទូទាត់", payment.payment_reference],
    ["អ្នកទទួល", receiverName],
    ["ថ្ងៃបញ្ជាក់ការទូទាត់", date],
  ];

  return <>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><p className="amount text-2xl sm:text-3xl">
      {money(payment.amount, payment.currency)} <span className="text-base font-medium">{payment.currency}</span>
    </p><StatusBadge status={payment.status} /></div>
    <dl className="grid gap-x-7 gap-y-4 border-t border-border pt-5 sm:grid-cols-2">
      {details.filter(([, value]) => value).map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-sm font-medium">{label}</dt>
          <dd className="mt-1 wrap-anywhere">{value}</dd>
        </div>
      ))}
    </dl>
    {payment.mode === "mock" && <p className="mt-4 text-sm font-bold text-amber-800">MOCK PAYMENT</p>}
  </>;
}
