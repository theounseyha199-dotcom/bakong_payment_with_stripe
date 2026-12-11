"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError, request, type Order } from "@/lib/api";
import { money } from "@/lib/payment";
import { Card } from "@/components/ui/card";
import { RequestRefund } from "@/components/request-refund";

export default function BuyerOrders() {
  const [orders, setOrders] = useState<Order[]>();
  const [error, setError] = useState<"sign-in" | "unavailable">();

  useEffect(() => {
    const controller = new AbortController();
    request<Order[]>("/api/v1/buyer/orders", { signal: controller.signal })
      .then(setOrders)
      .catch((reason) => {
        if (!controller.signal.aborted) {
          setError(reason instanceof ApiError && [401, 403].includes(reason.status) ? "sign-in" : "unavailable");
        }
      });
    return () => controller.abort();
  }, []);

  return (
    <section lang="en" className="mx-auto grid max-w-3xl gap-5">
      <h1 className="display">My orders</h1>
      <div className="flex flex-wrap gap-4">
        <Link href="/account/profile" className="underline">Profile</Link>
        <Link href="/history" className="underline">Payment history</Link>
        <Link href="/login" className="underline">Manage session</Link>
      </div>
      {error === "sign-in" && <Link className="underline" href="/login">Sign in with your Buyer account</Link>}
      {error === "unavailable" && <p role="alert">We couldn’t load your orders. Please try again.</p>}
      {!error && !orders && <p role="status">Loading your orders…</p>}
      {orders?.length === 0 && <p>You haven’t placed an order with this account yet.</p>}
      {!!orders?.length && (
        <ul className="grid gap-3">
          {orders.map((order) => (
            <li key={order.id}>
              <Card className="grid gap-2">
                <Link className="break-all font-semibold underline" href={`/account/orders/${order.id}`}>
                  {order.order_number} · {order.payment_environment}
                </Link>
                <p>{money(order.total_amount, order.currency)} · {order.status.replaceAll("_", " ")}{order.fulfillment_status && ` · ${order.fulfillment_status.replaceAll("_", " ")}` }</p>
                {order.status === "PAID" && order.payment_provider === "STRIPE" && <RequestRefund orderId={order.id} />}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
