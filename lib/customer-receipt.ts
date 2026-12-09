import { cookies } from "next/headers";
import { receiptPath, type PaymentReceipt } from "./customer-payment";

export async function fetchCustomerReceipt(reference: string): Promise<PaymentReceipt | null> {
  const jar = await cookies();
  const name = jar.has("gm_account") ? "gm_account" : "coffee_session";
  const session = jar.get(name)?.value;
  if (!session || !/^[A-Za-z0-9_-]{43}$/.test(session)) return null;
  const base = process.env.BAKONG_BACKEND_URL || "http://127.0.0.1:8001";
  const response = await fetch(`${base}${receiptPath(reference)}`, {
    headers: { Cookie: `${name}=${session}` },
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
  });
  if ([401, 403, 404].includes(response.status)) return null;
  if (!response.ok) throw new Error("Receipt unavailable");
  return response.json();
}
