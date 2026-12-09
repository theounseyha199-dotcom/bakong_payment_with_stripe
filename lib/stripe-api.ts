import { request } from "./api.ts";

export type StripeFlow = "elements" | "checkout";
export interface StripeAttempt {
  id: string;
  order_id: string;
  reference: string;
  flow: StripeFlow;
  save_card: boolean;
  mode: "sandbox";
  amount: string;
  currency: "USD";
  status: string;
  provider_status: string | null;
  transaction_validated: boolean;
  verified_at: string | null;
  refunded_minor: number;
  client_secret: string | null;
  checkout_url: string | null;
}
export interface StripeHistory extends StripeAttempt {
  order_number: string;
  product_names: string[];
}
export interface SavedCard { id: string; brand: string | null; last4: string | null }
export const verifiedStripe = (payment: StripeAttempt) =>
  payment.mode === "sandbox" && payment.status === "PAID" && payment.transaction_validated === true;
export function stripeRefundLabel(payment: Pick<StripeAttempt, "refunded_minor" | "amount">) {
  if (!payment.refunded_minor) return null;
  return BigInt(payment.refunded_minor) >= BigInt(payment.amount.replace(".", ""))
    ? "បានសងប្រាក់ទាំងស្រុង · Fully refunded" : "បានសងប្រាក់មួយផ្នែក · Partially refunded";
}

const path = (id: string) => `/api/v1/orders/${encodeURIComponent(id)}/payments/stripe`;
export const stripePayments = {
  get: (id: string) => request<StripeAttempt>(path(id)),
  verify: (id: string) => request<StripeAttempt>(`${path(id)}/verify`, { method: "POST" }),
  start: (id: string, flow: StripeFlow, save_card: boolean) => request<StripeAttempt>(path(id), {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ flow, save_card }),
  }),
  cancel: (id: string) => request<StripeAttempt>(`${path(id)}/cancel`, { method: "POST" }),
  savedCards: () => request<SavedCard[]>("/api/v1/stripe/customer/payment-methods"),
  detachCard: (id: string) => request<{ detached: boolean }>(
    `/api/v1/stripe/customer/payment-methods/${encodeURIComponent(id)}`, { method: "DELETE" }),
  history: () => request<StripeHistory[]>("/api/v1/stripe/payments"),
};
