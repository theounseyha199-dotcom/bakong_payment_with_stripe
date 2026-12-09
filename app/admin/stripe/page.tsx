import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminCookie, validSession } from "@/lib/admin-session";
import { stripeRefundLabel, type StripeAttempt } from "@/lib/stripe-api";
import { formatMinor, money } from "@/lib/payment";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/notice";
import { PageHeading } from "@/components/shop-ui";
import { StripeRefund } from "@/components/stripe-refund";
import { stripeAdminRequest } from "./actions";

interface Row extends StripeAttempt {
  order_number: string;
  intent_id: string | null; checkout_id: string | null; charge_id: string | null;
  card_brand: string | null; card_last4: string | null; created_at: string;
}
interface Result { gross_minor: number; refunded_minor: number; net_minor: number; successful_payments: number; pending_payments: number; review_required: number; payments: Row[] }
export default async function StripeAdmin({ searchParams }: { searchParams: Promise<{ status?: string; refund_status?: string; before?: string }> }) {
  const session = (await cookies()).get(adminCookie)?.value ?? "";
  if (!validSession(session, process.env.ADMIN_SESSION_SECRET ?? "")) redirect("/admin");
  const filter = await searchParams;
  const query = new URLSearchParams();
  for (const key of ["status", "refund_status", "before"] as const) if (filter[key]) query.set(key, filter[key]);
  const result: Result | null = await stripeAdminRequest(`/admin/stripe/payments?${query}`).catch(() => null);
  return <>
    <PageHeading title="Stripe Sandbox Dashboard" description="Stripe · TEST MODE · USD" />
    <Button asChild variant="outline"><Link href="/admin">Bakong Dashboard</Link></Button>
    {!result ? <Notice>មិនអាចផ្ទុក Stripe Admin API។</Notice> : <>
      <div className="my-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Stripe Sandbox Gross", formatMinor(BigInt(result.gross_minor), "USD")],
          ["Stripe Sandbox Refunds", formatMinor(BigInt(result.refunded_minor), "USD")],
          ["Stripe Sandbox Net", formatMinor(BigInt(result.net_minor), "USD")],
          ["ការទូទាត់ជោគជ័យ", result.successful_payments],
          ["កំពុងរង់ចាំ", result.pending_payments],
          ["ត្រូវការពិនិត្យ", result.review_required],
        ].map(([label, value]) => <Card key={label}><p>{label}</p><strong className="amount text-2xl">{value}</strong></Card>)}
      </div>
      <form className="my-4 flex flex-wrap items-end gap-3">
        <label className="grid gap-1">ស្ថានភាព<select className="field" name="status" defaultValue={filter.status ?? ""}><option value="">ទាំងអស់</option>{["PENDING", "PAID", "REVIEW_REQUIRED", "EXPIRED", "CANCELED"].map((status) => <option key={status}>{status}</option>)}</select></label>
        <label className="grid gap-1">Refund<select className="field" name="refund_status" defaultValue={filter.refund_status ?? ""}><option value="">ទាំងអស់</option>{["submitting", "pending", "succeeded", "failed", "canceled"].map((status) => <option key={status}>{status}</option>)}</select></label>
        <label className="grid gap-1">មុនថ្ងៃ<input className="field" type="date" name="before" defaultValue={filter.before} /></label>
        <Button type="submit">ត្រង</Button>
      </form>
      {result.payments.length === 0 ? <p>មិនមាន Stripe payment ក្នុងលទ្ធផល។</p> : <div className="space-y-3">{result.payments.map((row) =>
        <Card key={row.id} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="display">{row.reference}</h2><strong>{money(row.amount, row.currency)} · {row.status}</strong></div>
          <p>{row.order_number} · Stripe Sandbox</p>
          {stripeRefundLabel(row) && <p>{stripeRefundLabel(row)}</p>}
          <p>{row.flow} · {row.provider_status ?? "—"} · {row.transaction_validated ? "Validated" : "Awaiting validation"}</p>
          <details><summary>Payment details</summary>
            <dl className="mt-2 grid gap-2 font-mono text-sm wrap-anywhere">
              {Object.entries({ Payment: row.id, Order: row.order_id, PaymentIntent: row.intent_id, Checkout: row.checkout_id, Charge: row.charge_id,
                Card: row.card_last4 ? `${row.card_brand ?? "card"} •••• ${row.card_last4}` : null,
                Created: row.created_at, Verified: row.verified_at }).map(([label, value]) => <div key={label}><dt className="font-semibold">{label}</dt><dd>{value ?? "—"}</dd></div>)}
            </dl>
          </details>
          {row.transaction_validated && <StripeRefund id={row.id} />}
        </Card>)}</div>}
    </>}
  </>;
}
