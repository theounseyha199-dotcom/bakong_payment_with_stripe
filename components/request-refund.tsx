"use client";

import { useState, type FormEvent } from "react";
import { request } from "@/lib/api";
import { Button } from "@/components/ui/button";

export function RequestRefund({ orderId }: { orderId: string }) {
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      const reason = new FormData(event.currentTarget).get("reason");
      await request("/api/v1/buyer/refund-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_id: orderId, reason }),
      });
      setSubmitted(true);
      setStatus("Refund request sent for review.");
    } catch {
      setStatus("Could not request a refund. This order may already have a request.");
    } finally {
      setPending(false);
    }
  }

  return (
    <details>
      <summary className="cursor-pointer underline">Request a Stripe Sandbox refund</summary>
      {!submitted && (
        <form onSubmit={submit} className="mt-3 grid gap-3">
          <label className="grid gap-1">Reason
            <textarea className="field" required maxLength={240} name="reason" />
          </label>
          <Button disabled={pending}>Submit request</Button>
        </form>
      )}
      {status && <p className="mt-2" role="status">{status}</p>}
    </details>
  );
}
