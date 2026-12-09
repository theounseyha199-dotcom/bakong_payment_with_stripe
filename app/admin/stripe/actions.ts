"use server";
import { cookies } from "next/headers";
import { adminCookie, validSession } from "@/lib/admin-session";

export async function stripeAdminRequest(path: string, body?: string) {
  const session = (await cookies()).get(adminCookie)?.value ?? "";
  if (!validSession(session, process.env.ADMIN_SESSION_SECRET ?? "")) throw new Error("Unauthorized");
  // Restrict the Server Action to the admin Stripe surface, including on direct invocation.
  if (!/^\/(admin\/stripe\/payments(?:\?[^#]*)?|admin\/payments\/[a-f0-9]{32}\/refunds)$/.test(path)
      || (body && !path.endsWith("/refunds"))) throw new Error("Invalid path");
  const backend = process.env.BAKONG_BACKEND_URL ?? "http://127.0.0.1:8001";
  const response = await fetch(`${backend}/api/v1${path}`, {
    method: body ? "POST" : "GET", body, cache: "no-store", redirect: "error",
    headers: { Authorization: `Bearer ${process.env.BAKONG_ADMIN_TOKEN ?? ""}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    if (result?.detail === "stripe_refund_exceeds_remaining") throw new Error("refund_exceeds_remaining");
    throw new Error("Stripe admin request failed");
  }
  return response.json();
}

export async function manageRefund(id: string, amount?: number, requestId?: string, reason?: string) {
  if (!/^[a-f0-9]{32}$/.test(id)) return { error: "invalid_payment" };
  try {
    const body = requestId ? JSON.stringify({ amount_minor: amount ?? null, request_id: requestId, currency: "USD", reason: reason || null }) : undefined;
    return { data: await stripeAdminRequest(`/admin/payments/${id}/refunds`, body) };
  } catch (error) {
    return { error: error instanceof Error && error.message === "refund_exceeds_remaining" ? "refund_exceeds_remaining" : "unavailable" };
  }
}
