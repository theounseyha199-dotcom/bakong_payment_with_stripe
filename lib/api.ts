import type { CustomerPayment } from "./customer-payment";
import type { Currency, Payment } from "./payment";

export interface Product { payment_provider: "BAKONG" | "STRIPE"; id: number; name: string; description: string; price: string; currency: Currency; image_url?: string | null; available_stock?: number }
export interface CartLine { product_id: number; quantity: number }
export interface Order {
  payment_provider: "BAKONG" | "STRIPE"; payment_environment: string; id: string; order_number: string; total_amount: string; currency: Currency; status: string; fulfillment_status?: string | null;
  items: (CartLine & { unit_price: string; subtotal: string })[];
}
export interface Health {
  mode: "mock" | "real"; configured: boolean; merchant: string;
  verify_interval: number; poll_seconds: number; default_currency: Currency;
}
export class ApiError extends Error {
  readonly status: number;
  readonly retryAfter: number;

  constructor(message: string, status: number, retryAfter = 0) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const timeout = AbortSignal.timeout(15000);
  const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  const response = await fetch(path, { ...init, signal, credentials: "same-origin", cache: "no-store" });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new ApiError(typeof body?.detail === "string" ? body.detail : `Request failed (HTTP ${response.status})`,
                       response.status, Number(response.headers.get("Retry-After")) || 0);
  }
  return response.json();
}
const orderPath = (id: string) => `/api/v1/orders/${encodeURIComponent(id)}`;
const paymentPath = (id: string) => `/api/v1/payments/${encodeURIComponent(id)}`;
export const api = {
  health: () => request<Health>("/api/health/bakong"),
  products: (currency: Currency) => request<Product[]>(`/api/v1/products?currency=${currency}`),
  order: (id: string) => request<Order>(orderPath(id)),
  history: () => request<CustomerPayment[]>("/api/v1/payments"),
  createOrder: (currency: Currency, items: CartLine[]) => request<Order>("/api/v1/buyer/orders", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ currency, items }),
  }),
  orderPayment: (id: string) => request<Payment | null>(`${orderPath(id)}/payment`),
  generate: (id: string) => request<Payment>(`${orderPath(id)}/payments/khqr`, { method: "POST" }),
  payment: (id: string) => request<Payment>(paymentPath(id)),
  verify: (id: string, signal?: AbortSignal) => request<Payment>(`${paymentPath(id)}/verify`, { method: "POST", signal }),
};
