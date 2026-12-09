"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { request, type Order } from "@/lib/api";
import { money } from "@/lib/payment";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type Event = { new_status: string; created_at: string };

export default function BuyerOrder() {
  const { id } = useParams<{ id: string }>();
  const path = `/api/v1/buyer/orders/${encodeURIComponent(id)}`;
  const [order, setOrder] = useState<Order>();
  const [timeline, setTimeline] = useState<Event[]>([]);
  const [feedback, setFeedback] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    Promise.all([request<Order>(path, options), request<Event[]>(`${path}/timeline`, options)])
      .then(([current, events]) => { setOrder(current); setTimeline(events); })
      .catch(() => {
        if (!controller.signal.aborted) setFeedback("Could not load this order. Check your Buyer session.");
      });
    return () => controller.abort();
  }, [path]);

  async function cancel() {
    setPending(true);
    try {
      setOrder(await request<Order>(`${path}/cancel`, { method: "POST" }));
      setTimeline(await request<Event[]>(`${path}/timeline`));
      setFeedback("Order canceled.");
    } catch {
      setFeedback("Could not cancel the order.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section lang="en" className="mx-auto grid max-w-3xl gap-4">
      <Link href="/account/orders" className="underline">Back to my orders</Link>
      <h1 className="display">Order tracking</h1>
      {feedback && <p role="status">{feedback}</p>}
      {!order && !feedback && <p role="status">Loading order…</p>}
      {order && (
        <>
          <Card className="grid gap-3">
            <p className="break-all font-semibold">{order.order_number}</p>
            <p>{money(order.total_amount, order.currency)} · Payment {order.status.replaceAll("_", " ")}</p>
            {order.fulfillment_status && <p>Fulfillment {order.fulfillment_status.replaceAll("_", " ")}</p>}
            <Link href={`/checkout/${order.id}`} className="underline">View checkout and payment</Link>
            {order.status === "PENDING" && order.fulfillment_status === "AWAITING_PAYMENT" && (
              <details>
                <summary className="cursor-pointer underline">Cancel order</summary>
                <p className="my-2">Canceling releases the reserved stock. If you already sent payment, check its status first.</p>
                <Button disabled={pending} variant="outline" onClick={cancel}>Confirm cancellation</Button>
              </details>
            )}
          </Card>
          <Card>
            <h2 className="mb-3 font-semibold">Fulfillment history</h2>
            {!timeline.length ? <p>No fulfillment updates yet.</p> : (
              <ol className="grid gap-2">
                {timeline.map((event) => (
                  <li key={event.new_status + event.created_at}>
                    {event.new_status.replaceAll("_", " ")} · <time dateTime={event.created_at}>
                      {new Date(event.created_at).toLocaleString()}
                    </time>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </>
      )}
    </section>
  );
}
