import type { Currency, PaymentStatus } from "./payment";

export interface CustomerPayment {
  order_number: string;
  product_names: string[];
  payment_reference: string;
  paid_at: string | null;
  amount: string;
  currency: Currency;
  status: PaymentStatus;
  mode: "mock" | "real";
}

export interface PaymentReceipt extends CustomerPayment {
  receiver_name: string | null;
  items: { name: string; quantity: number }[];
}

export const customerStatus: Record<PaymentStatus, string> = {
  PENDING: "កំពុងរង់ចាំការទូទាត់",
  PAID: "បានទូទាត់",
  EXPIRED: "ការទូទាត់ផុតកំណត់",
  CANCELED: "ការទូទាត់ត្រូវបានលុបចោល",
  REVIEW_REQUIRED: "ការទូទាត់កំពុងរង់ចាំការពិនិត្យ",
};

export function paymentDate(value: string | null) {
  if (!value) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Intl.DateTimeFormat("km-KH", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Phnom_Penh",
  }).format(time) : null;
}

export const receiptPath = (reference: string) => `/api/v1/payments/receipts/${encodeURIComponent(reference)}`;

export function filterCustomerPayments(payments: CustomerPayment[], currency: string, status: string) {
  return payments.filter((payment) =>
    (!currency || payment.currency === currency) && (!status || payment.status === status));
}
