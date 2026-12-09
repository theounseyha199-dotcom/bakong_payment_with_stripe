"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, CreditCard, QrCode, SlidersHorizontal } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { CustomerPayment } from "@/lib/customer-payment";
import { CustomerPaymentDetails } from "@/components/customer-payment-details";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, LoadingRows, PageHeading, StatusBadge } from "@/components/shop-ui";
import { Badge } from "@/components/ui/badge";
import { customerStatus, filterCustomerPayments } from "@/lib/customer-payment";
import { Notice } from "@/components/notice";

import { stripePayments, stripeRefundLabel, verifiedStripe, type StripeHistory } from "@/lib/stripe-api";
import { money } from "@/lib/payment";

export default function History() {
  const [payments, setPayments] = useState<CustomerPayment[]>();
  const [stripe, setStripe] = useState<StripeHistory[]>([]);
  const [stripeError, setStripeError] = useState(false);
  const [stripeLoading, setStripeLoading] = useState(true);
  const [error, setError] = useState(false);
  const [currency, setCurrency] = useState("");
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
    }).finally(() => { if (active) setStripeLoading(false); });
    return () => { active = false; };
  }, []);
  const filtered = filterCustomerPayments(payments ?? [], currency, status);
  const filteredStripe = stripe.filter((row) => (!currency || row.currency === currency) && (!status || row.status === status));
  const showBothProviders = filtered.length > 0 && filteredStripe.length > 0;
  const hasPayments = !!payments?.length || !!stripe.length;
  const settled = (!!payments || error) && !stripeLoading;
  return <>
    <PageHeading title="ប្រវត្តិការទូទាត់" description="មើលស្ថានភាពការទូទាត់ និងបង្កាន់ដៃរបស់អ្នក។" />
    {hasPayments && <div className="mb-6 grid items-end gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto]">
      <span className="flex min-h-11 items-center gap-2 text-sm font-semibold"><SlidersHorizontal aria-hidden="true" className="size-4" /> ត្រង</span>
      <label className="grid min-w-0 gap-1 text-sm">រូបិយប័ណ្ណ<select className="field w-full" value={currency} onChange={(event) => setCurrency(event.target.value)}>
        <option value="">ទាំងអស់</option><option>USD</option><option>KHR</option>
      </select></label>
      <label className="grid min-w-0 gap-1 text-sm">ស្ថានភាព<select className="field w-full" value={status} onChange={(event) => setStatus(event.target.value)}>
        <option value="">ទាំងអស់</option>{Object.entries(customerStatus).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      {(currency || status) && <Button type="button" variant="outline" onClick={() => { setCurrency(""); setStatus(""); }}>សម្អាតតម្រង</Button>}
    </div>}
    {error && <Notice>មិនអាចផ្ទុកប្រវត្តិការទូទាត់បាន។ សូមសាកល្បងម្ដងទៀត។</Notice>}
    {!settled && !hasPayments && <LoadingRows label="កំពុងផ្ទុកប្រវត្តិ…" />}
    {settled && !error && !stripeError && !hasPayments && <EmptyState message="មិនទាន់មានការទូទាត់ក្នុង session នេះ។" toMenu />}
    {settled && hasPayments && filtered.length === 0 && filteredStripe.length === 0 && <EmptyState message="មិនមានការទូទាត់ដែលត្រូវនឹងការត្រង។" />}
    {stripeError && <Notice>មិនអាចផ្ទុកប្រវត្តិ Stripe Sandbox។</Notice>}
    <div className={`grid items-start gap-6 ${showBothProviders ? "lg:grid-cols-2" : ""}`}>
      {filtered.length > 0 && <section aria-labelledby="bakong-history" className="grid min-w-0 gap-3">
        <h2 id="bakong-history" className="flex items-center gap-2 text-lg font-bold text-primary" lang="en">
          <QrCode aria-hidden="true" className="size-5" /> Bakong KHQR
        </h2>
        <div className={`grid gap-4 ${showBothProviders ? "" : "lg:grid-cols-2"}`}>
          {filtered.map((payment) => <Card key={payment.payment_reference} className="min-w-0 rounded-[1.5rem]">
            <CustomerPaymentDetails payment={payment} />
            <Button asChild variant="outline" className="mt-6">
              <Link href={`/receipt/${encodeURIComponent(payment.payment_reference)}`}>
                {payment.status === "PAID" ? "មើលបង្កាន់ដៃ" : "មើលព័ត៌មានការទូទាត់"} <ArrowUpRight aria-hidden="true" />
              </Link>
            </Button>
          </Card>)}
        </div>
      </section>}
      {filteredStripe.length > 0 && <section aria-labelledby="stripe-history" className="grid min-w-0 gap-3">
        <h2 id="stripe-history" className="flex flex-wrap items-center gap-2 text-lg font-bold text-primary" lang="en">
          <CreditCard aria-hidden="true" className="size-5" /> Stripe <Badge tone="warning">SANDBOX</Badge>
        </h2>
        <div className={`grid gap-4 ${showBothProviders ? "" : "lg:grid-cols-2"}`}>
          {filteredStripe.map((row) => {
            const refund = stripeRefundLabel(row);
            return <Card key={row.reference} className="min-w-0 space-y-4 rounded-[1.5rem]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="amount text-2xl">{money(row.amount, row.currency)} <span className="text-sm">{row.currency}</span></p>
                <StatusBadge status={row.status} />
              </div>
              <dl className="grid gap-x-5 gap-y-3 border-t border-border pt-4 text-sm sm:grid-cols-2">
                <div><dt className="text-subtle">លេខបញ្ជាទិញ</dt><dd className="wrap-anywhere">{row.order_number}</dd></div>
                <div><dt className="text-subtle">ផលិតផល</dt><dd className="wrap-anywhere">{row.product_names.join(", ")}</dd></div>
                <div><dt className="text-subtle">លេខយោង</dt><dd className="wrap-anywhere">{row.reference}</dd></div>
                {row.verified_at && <div><dt className="text-subtle">ថ្ងៃផ្ទៀងផ្ទាត់</dt><dd>{new Date(row.verified_at).toLocaleString()}</dd></div>}
              </dl>
              {refund && <Badge>{refund}</Badge>}
              <div>
                <Button asChild variant="outline"><Link href={`/stripe/${row.order_id}`}>
                  {verifiedStripe(row) ? "មើលបង្កាន់ដៃ" : "មើលព័ត៌មានការទូទាត់"} <ArrowUpRight aria-hidden="true" />
                </Link></Button>
              </div>
            </Card>;
          })}
        </div>
      </section>}
    </div>
  </>;
}
