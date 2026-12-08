"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { CustomerPayment } from "@/lib/customer-payment";
import { CustomerPaymentDetails } from "@/components/customer-payment-details";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, LoadingRows, PageHeading } from "@/components/shop-ui";
import { customerStatus, filterCustomerPayments } from "@/lib/customer-payment";
import { Notice } from "@/components/notice";

import { stripePayments, stripeRefundLabel, verifiedStripe, type StripeHistory } from "@/lib/stripe-api";
import { money } from "@/lib/payment";

export default function History() {
  const [payments, setPayments] = useState<CustomerPayment[]>();
  const [stripe, setStripe] = useState<StripeHistory[]>([]);
  const [stripeError, setStripeError] = useState(false);
  const [error, setError] = useState(false);
  const [currency, setCurrency] = useState("");
  const [provider, setProvider] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  useEffect(() => {
    let active = true;
    api.history().then((history) => { if (active) setPayments(history); }).catch((reason) => {
      if (!active) return;
      if (reason instanceof ApiError && reason.status === 401) setPayments([]);
      else setError(true);
    });
    stripePayments.history().then((items) => { if (active) setStripe(items); }).catch((reason) => {
      if (active && (!(reason instanceof ApiError) || reason.status !== 401)) setStripeError(true);
    });
    return () => { active = false; };
  }, []);
  const matches = (order: string, reference: string) =>
    `${order} ${reference}`.toLowerCase().includes(search.trim().toLowerCase());
  const filtered = provider === "stripe" ? [] : filterCustomerPayments(payments ?? [], currency, status)
    .filter((item) => matches(item.order_number, item.payment_reference));
  const filteredStripe = provider === "bakong" ? [] : stripe.filter((row) =>
    (!currency || row.currency === currency) && (!status || row.status === status) && matches(row.order_number, row.reference));
  return <>
    <PageHeading title="ប្រវត្តិការទូទាត់" />
    {(!!payments?.length || !!stripe.length) && <div className="mb-5 flex flex-wrap gap-3">
      <label className="grid gap-1 text-sm">ស្វែងរកលេខបញ្ជាទិញ ឬលេខយោង
        <input className="field" type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
      </label>
      <label className="grid gap-1 text-sm">វិធីទូទាត់
        <select className="field" value={provider} onChange={(e) => setProvider(e.target.value)}>
          <option value="">ទាំងអស់</option><option value="bakong">Bakong KHQR</option><option value="stripe">Stripe Sandbox</option>
        </select>
      </label>
      <label className="grid gap-1 text-sm">រូបិយប័ណ្ណ<select className="field" value={currency} onChange={(event) => setCurrency(event.target.value)}>
        <option value="">ទាំងអស់</option><option>USD</option><option>KHR</option>
      </select></label>
      <label className="grid gap-1 text-sm">ស្ថានភាព<select className="field max-w-full" value={status} onChange={(event) => setStatus(event.target.value)}>
        <option value="">ទាំងអស់</option>{Object.entries(customerStatus).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
    </div>}
    {error && <Notice>មិនអាចផ្ទុកប្រវត្តិការទូទាត់បាន។ សូមសាកល្បងម្ដងទៀត។</Notice>}
    {!payments && !error && <LoadingRows label="កំពុងផ្ទុកប្រវត្តិ…" />}
    {payments?.length === 0 && stripe.length === 0 && <EmptyState message="មិនទាន់មានការទូទាត់ក្នុង session នេះ។" toMenu />}
    {(!!payments?.length || !!stripe.length) && filtered.length + filteredStripe.length === 0 && <EmptyState message="មិនមានការទូទាត់ដែលត្រូវនឹងការត្រង។" />}
    <div className="grid gap-4 lg:grid-cols-2">{filtered.map((payment) => <Card key={payment.payment_reference}>
      <CustomerPaymentDetails payment={payment} />
      <Button asChild variant="outline" className="mt-6">
        <Link href={`/receipt/${encodeURIComponent(payment.payment_reference)}`}>
          {payment.status === "PAID" ? "មើលបង្កាន់ដៃ" : "មើលព័ត៌មានការទូទាត់"}
        </Link>
      </Button>
    </Card>)}</div>
    {stripeError && <Notice>មិនអាចផ្ទុកប្រវត្តិ Stripe Sandbox។</Notice>}
    <div className="mt-4 grid gap-4 lg:grid-cols-2">{filteredStripe.map((row) => <Card key={row.reference} className="space-y-2">
        <h2 className="display">{row.order_number}</h2>
        <p>{row.product_names.join(", ")}</p><p>Stripe Card · SANDBOX</p>
        <p className="amount">{money(row.amount, row.currency)} {row.currency}</p>
        <p>{customerStatus[row.status as keyof typeof customerStatus] ?? row.status}</p>
        {stripeRefundLabel(row) && <p>{stripeRefundLabel(row)}</p>}
        <p className="wrap-anywhere">លេខយោង {row.reference}</p>
        {row.verified_at && <p>ថ្ងៃផ្ទៀងផ្ទាត់ {new Date(row.verified_at).toLocaleString()}</p>}
        <Button asChild variant="outline"><Link href={`/stripe/${row.order_id}`}>
          {verifiedStripe(row) ? "មើលបង្កាន់ដៃ" : "មើលព័ត៌មានការទូទាត់"}
        </Link></Button>
      </Card>)}</div>
  </>;
}
