"use client";
import { usePaymentUpdates } from "@/lib/use-payment-updates";

import Link from "next/link";
import Script from "next/script";
import { useCallback, useEffect, useRef, useState } from "react";
import { CreditCard } from "lucide-react";
import { api, ApiError, type Order } from "@/lib/api";
import { money } from "@/lib/payment";
import { stripePayments, stripeRefundLabel, verifiedStripe, type SavedCard, type StripeAttempt, type StripeFlow } from "@/lib/stripe-api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckoutSteps, LoadingRows, PageHeading } from "@/components/shop-ui";
import { Badge } from "@/components/ui/badge";
import { Notice } from "@/components/notice";
import { PrintReceipt } from "@/components/print-receipt";

type Element = { mount(node: HTMLElement): void; destroy(): void; on(event: "ready", callback: () => void): void };
type Elements = { create(type: "payment"): Element };
type StripeJS = {
  elements(options: { clientSecret: string }): Elements;
  confirmPayment(options: { elements: Elements; confirmParams: { return_url: string }; redirect: "if_required" }):
    Promise<{ error?: { type?: string; code?: string; decline_code?: string } }>;
};
declare global { interface Window { Stripe?: (publishableKey: string) => StripeJS | null } }
const buildKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";

function CardForm({ secret, verify }: { secret: string; verify: () => Promise<void> }) {
  const [testKey, setTestKey] = useState<string | null>(buildKey || null);
  useEffect(() => {
    if (buildKey) return;
    const controller = new AbortController();
    fetch("/api/v1/stripe/config", { signal: controller.signal })
      .then(response => response.json())
      .then(config => setTestKey(config.publishable_key ?? ""))
      .catch(() => { if (!controller.signal.aborted) setTestKey(""); });
    return () => controller.abort();
  }, []);
  const [scriptReady, setScriptReady] = useState(false);
  const [elementReady, setElementReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const mount = useRef<HTMLDivElement>(null);
  const state = useRef<{ stripe: StripeJS; elements: Elements }>(null);
  const locked = useRef(false);
  useEffect(() => {
    if (!scriptReady || !mount.current || !testKey?.startsWith("pk_test_")) return;
    const stripe = window.Stripe?.(testKey);
    if (!stripe) return;
    const elements = stripe.elements({ clientSecret: secret });
    const element = elements.create("payment");
    element.on("ready", () => setElementReady(true));
    element.mount(mount.current);
    state.current = { stripe, elements };
    return () => { state.current = null; element.destroy(); };
  }, [secret, scriptReady, testKey]);
  async function confirm() {
    if (!state.current || locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      const { stripe, elements } = state.current;
      const result = await stripe.confirmPayment({
        elements, confirmParams: { return_url: window.location.origin + window.location.pathname }, redirect: "if_required",
      });
      if (result.error) {
        const kind = result.error.decline_code ?? result.error.code;
        setError(kind === "insufficient_funds" ? "កាតសាកល្បងមានទឹកប្រាក់មិនគ្រប់គ្រាន់។" :
          kind === "card_declined" || result.error.type === "card_error" ? "កាតសាកល្បងត្រូវបានបដិសេធ។" :
          "មិនអាចបញ្ជាក់ការទូទាត់។ សូមពិនិត្យព័ត៌មាន ឬផ្ទៀងផ្ទាត់ស្ថានភាពម្ដងទៀត។");
      } else await verify();
    } catch { setError("មិនអាចបញ្ជាក់ស្ថានភាពឥឡូវនេះ។ សូមចុចផ្ទៀងផ្ទាត់ម្ដងទៀត។"); }
    finally { locked.current = false; setBusy(false); }
  }
  if (testKey === null) return <p>Loading Stripe…</p>;
  if (!testKey.startsWith("pk_test_")) return <Notice>ត្រូវកំណត់ NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ជា Stripe test key។</Notice>;
  return <form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); void confirm(); }}>
    <Script src="https://js.stripe.com/v3/" onReady={() => setScriptReady(true)} onError={() => setError("មិនអាចផ្ទុក Stripe.js។ សូមផ្ទុកទំព័រឡើងវិញ។")} />
    {error && <Notice>{error}</Notice>}
    {!elementReady && !error && <p role="status">កំពុងផ្ទុក Stripe Payment Element…</p>}
    <div ref={mount} aria-label="Stripe test card fields" />
    <Button type="submit" disabled={!elementReady || busy}>{busy ? "កំពុងបញ្ជាក់…" : "បញ្ជាក់ការទូទាត់សាកល្បង"}</Button>
  </form>;
}

function SavedCards() {
  const [cards, setCards] = useState<SavedCard[]>();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  async function manage(id?: string) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true); setError(false);
    try {
      if (id) await stripePayments.detachCard(id);
      setCards(await stripePayments.savedCards());
    } catch { setError(true); }
    finally { locked.current = false; setBusy(false); }
  }
  return <div className="space-y-2 print:hidden">
    <Button variant="outline" disabled={busy} onClick={() => void manage()}>មើលកាតសាកល្បងដែលបានរក្សាទុក</Button>
    {error && <Notice>មិនអាចទាញព័ត៌មានកាតសាកល្បង។ សូមព្យាយាមម្ដងទៀត។</Notice>}
    {cards?.length === 0 && <p role="status">មិនមានកាតសាកល្បងដែលបានរក្សាទុក។</p>}
    {cards?.map((card) => <div className="flex flex-wrap items-center gap-3" key={card.id}>
      <span>{card.brand ?? "Card"} •••• {card.last4 ?? "—"}</span>
      <Button variant="outline" disabled={busy} onClick={() => void manage(card.id)}>ដកកាតសាកល្បង</Button>
    </div>)}
  </div>;
}

export function StripeCheckout({ id }: { id: string }) {
  const [order, setOrder] = useState<Order>();
  const [payment, setPayment] = useState<StripeAttempt>();
  const [secret, setSecret] = useState("");
  const [flow, setFlow] = useState<StripeFlow>("checkout");
  const [saveCard, setSaveCard] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const verify = useCallback(async (automatic = false) => {
    if (locked.current) return;
    locked.current = true;
    if (!automatic) { setBusy(true); setError(""); }
    try {
      const updated = await stripePayments.verify(id);
      setPayment(current => current?.status === "PAID" ? current : updated);
    }
    catch { if (!automatic) setError("មិនអាចផ្ទៀងផ្ទាត់ឥឡូវនេះ។ សូមព្យាយាមផ្ទៀងផ្ទាត់ម្ដងទៀត។"); }
    finally { locked.current = false; if (!automatic) setBusy(false); }
  }, [id]);

  useEffect(() => {
    const url = new URL(window.location.href);
    const returned = url.searchParams.has("payment_intent") || url.searchParams.has("returned");
    if (url.search) window.history.replaceState(null, "", url.pathname);
    let active = true;
    api.order(id).then(async (value) => {
      if (!active) return;
      if (value.payment_provider !== "STRIPE") { setError("ការបញ្ជាទិញនេះប្រើវិធីផ្សេង។"); return; }
      setOrder(value);
      try {
        const current = await stripePayments.get(id);
        if (active) { setPayment(current); if (returned && !verifiedStripe(current)) void verify(); }
      } catch (reason) {
        if (active && (!(reason instanceof ApiError) || reason.status !== 404)) setError("មិនអាចផ្ទុកស្ថានភាព Stripe។");
      }
    }).catch(() => { if (active) setError("មិនអាចផ្ទុកការបញ្ជាទិញនេះបាន។"); });
    return () => { active = false; };
  }, [id, verify]);

  const status = payment?.status;
  const refresh = useCallback(async () => {
    const updated = await stripePayments.get(id);
    setPayment(current => current?.order_id === id ? updated : current);
  }, [id]);
  const live = usePaymentUpdates("stripe", id, payment?.order_id === id && status === "PENDING", refresh);
  useEffect(() => {
    if (live || status !== "PENDING") return;
    let delay = 5000;
    const end = Date.now() + 90000;
    let timer: ReturnType<typeof setTimeout>;
    let active = true;
    async function poll() {
      await verify(true);
      if (!active || Date.now() >= end) return;
      delay = Math.min(delay * 1.5, 15000);
      timer = setTimeout(poll, delay);
    }
    timer = setTimeout(poll, delay);
    return () => { active = false; clearTimeout(timer); };
  }, [live, status, verify]);

  async function start() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      const current = await stripePayments.start(id, payment?.flow ?? flow, payment?.save_card ?? (flow === "elements" && saveCard));
      const { client_secret, checkout_url, ...safe } = current;
      setPayment({ ...safe, client_secret: null, checkout_url: null });
      if (checkout_url) window.location.assign(checkout_url);
      if (client_secret) setSecret(client_secret);
    } catch (reason) {
      const code = reason instanceof ApiError ? reason.message : "";
      setError(code === "stripe_test_publishable_key_required" ? "ត្រូវកំណត់ Stripe test Publishable Key។" :
        code === "stripe_sandbox_configuration_required" ? "Backend Stripe Sandbox configuration មិនទាន់គ្រប់គ្រាន់។" :
        "មិនអាចបន្តការទូទាត់បាន។ សូមផ្ទៀងផ្ទាត់ស្ថានភាព ឬសាកល្បងម្ដងទៀត។");
    } finally { locked.current = false; setBusy(false); }
  }

  async function cancel() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true); setError("");
    try { setPayment(await stripePayments.cancel(id)); setSecret(""); }
    catch { setError("មិនអាចលុបចោលការទូទាត់។ សូមផ្ទៀងផ្ទាត់ស្ថានភាពម្ដងទៀត។"); }
    finally { locked.current = false; setBusy(false); }
  }
  const paid = payment && verifiedStripe(payment);
  const canConfirm = status === "PENDING" && !["processing", "requires_capture", "succeeded"].includes(payment?.provider_status ?? "");
  return <>
    <PageHeading title={paid ? "ការទូទាត់សាកល្បងបានជោគជ័យ" : "ទូទាត់ដោយកាត Stripe"} />
    <CheckoutSteps step={paid ? 4 : 3} provider="STRIPE" />
    {error && <Notice>{error}</Notice>}
    {!order && !error && <LoadingRows label="កំពុងផ្ទុកការបញ្ជាទិញ…" />}
    {order && <Card className="receipt-print mx-auto max-w-2xl space-y-5 rounded-[1.5rem]">
      <Badge tone="warning" lang="en"><CreditCard aria-hidden="true" /> STRIPE SANDBOX · TEST MODE</Badge>
      <p lang="en" className="text-sm text-subtle">Test payment. No real money will be charged.</p>
      <dl className="grid gap-3 rounded-xl border border-border bg-muted p-4 sm:grid-cols-2">
        <div><dt>ការបញ្ជាទិញ</dt><dd>{order.order_number}</dd></div>
        <div><dt>ផលិតផល</dt><dd>Stripe Test Payment × {order.items[0]?.quantity}</dd></div>
        <div><dt>សរុប</dt><dd className="amount text-2xl">{money(order.total_amount, "USD")} USD</dd></div>
        {payment && <div><dt>លេខយោង</dt><dd className="wrap-anywhere">{payment.reference}</dd></div>}
        {paid && stripeRefundLabel(payment) && <div><dt>Refund</dt><dd>{stripeRefundLabel(payment)}</dd></div>}
        {paid && payment.verified_at && <div><dt>ថ្ងៃផ្ទៀងផ្ទាត់</dt><dd>{new Date(payment.verified_at).toLocaleString()}</dd></div>}
      </dl>
      <p role="status">{paid ? "Backend បានផ្ទៀងផ្ទាត់ការទូទាត់សាកល្បង។" : busy ? "កំពុងទាក់ទង Stripe…" :
        status === "REVIEW_REQUIRED" ? "ត្រូវការត្រួតពិនិត្យ · Requires review" :
        status === "CANCELED" ? "បានលុបចោល · Canceled" :
        status === "EXPIRED" ? "ការទូទាត់ផុតកំណត់ · Expired" :
        payment?.provider_status === "requires_action" ? "សូមបញ្ចប់ការផ្ទៀងផ្ទាត់កាត · Authentication required" :
        payment?.provider_status === "processing" || payment?.provider_status === "requires_capture" ?
          "Stripe កំពុងដំណើរការ · Processing. សូមផ្ទៀងផ្ទាត់ស្ថានភាព។" :
        status === "PENDING" ? "កំពុងរង់ចាំការទូទាត់ · Pending" : ""}</p>
      {!payment && <fieldset className="grid gap-3">
        <legend className="mb-2 font-semibold">ជ្រើសរើសរបៀបបង្ហាញ</legend>
        <label className="flex min-h-11 items-center gap-3 rounded-xl border border-border px-3 py-2 has-checked:bg-muted"><input className="accent-primary" type="radio" name="stripe-flow" checked={flow === "checkout"} onChange={() => setFlow("checkout")} /> Stripe-hosted Checkout</label>
        <label className="flex min-h-11 items-center gap-3 rounded-xl border border-border px-3 py-2 has-checked:bg-muted"><input className="accent-primary" type="radio" name="stripe-flow" checked={flow === "elements"} onChange={() => setFlow("elements")} /> Stripe Payment Element</label>
        {flow === "elements" && <label className="flex min-h-11 items-center gap-3 px-3 py-2"><input className="accent-primary" type="checkbox" checked={saveCard} onChange={(event) => setSaveCard(event.target.checked)} /> រក្សាទុកកាតសាកល្បងសម្រាប់ session នេះ</label>}
      </fieldset>}
      {payment && secret && canConfirm && <CardForm secret={secret} verify={() => verify()} />}
      <div className="flex flex-wrap gap-2 print:hidden">
        {(!payment || (canConfirm && !secret)) && <Button disabled={busy} onClick={start}>{payment ? "បន្តការទូទាត់សាកល្បង" : "ចាប់ផ្ដើមការទូទាត់សាកល្បង"}</Button>}
        {payment && status === "PENDING" && <Button variant="outline" disabled={busy} onClick={() => void verify()}>ផ្ទៀងផ្ទាត់ការទូទាត់</Button>}
        {status === "PENDING" && payment?.flow === "elements" &&
          <Button variant="outline" disabled={busy} onClick={() => void cancel()}>លុបចោលការទូទាត់សាកល្បង</Button>}
        {paid && <PrintReceipt />}
        <Button asChild variant="outline"><Link href="/catalog">មើល Menu</Link></Button>
      </div>
      {paid && <SavedCards />}
    </Card>}
  </>;
}
