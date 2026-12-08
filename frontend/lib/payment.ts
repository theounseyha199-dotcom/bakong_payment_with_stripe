export type Currency = "USD" | "KHR";
export type PaymentStatus = "PENDING" | "PAID" | "EXPIRED" | "CANCELED" | "REVIEW_REQUIRED";
export interface Payment {
  order_id: string;
  payment_id: string;
  payment_reference: string;
  receiver_account: string;
  amount: string;
  currency: Currency;
  qr_image_url: string;
  expires_at: string;
  status: PaymentStatus;
  transaction_validated: boolean;
  review_reason: string | null;
  mode: "mock" | "real";
}
export function isVerified(payment: Payment) {
  return payment.status === "PAID" && payment.transaction_validated === true;
}
export function canPoll(payment: Payment, deadline: number, now: number) {
  return payment.status === "PENDING" && now < Math.min(deadline, Date.parse(payment.expires_at));
}
export function toMinor(amount: string, currency: Currency) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(amount);
  if (!match) throw new Error("Invalid catalog amount");
  const whole = BigInt(match[1]);
  const fraction = BigInt((match[2] ?? "").padEnd(2, "0"));
  if (currency === "KHR" && fraction !== 0n) throw new Error("Invalid KHR catalog amount");
  return currency === "USD" ? whole * 100n + fraction : whole;
}
export function formatMinor(amount: bigint, currency: Currency) {
  const whole = currency === "USD" ? amount / 100n : amount;
  const grouped = new Intl.NumberFormat("en-US").format(whole);
  return currency === "USD" ? `$${grouped}.${String(amount % 100n).padStart(2, "0")}` : `៛${grouped}`;
}
export function money(amount: string, currency: Currency) {
  return formatMinor(toMinor(amount, currency), currency);
}
