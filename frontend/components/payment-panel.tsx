"use client";
import { usePaymentUpdates } from "@/lib/use-payment-updates";
import Image from "next/image";
import Link from "next/link";
import { QrCode } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, type Health } from "@/lib/api";
import { canPoll, isVerified, money, type Payment } from "@/lib/payment";
import { CheckoutSteps, LoadingRows, PageHeading, StatusBadge } from "@/components/shop-ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/notice";

export function PaymentPanel({ id }: { id: string }) {
  const [payment, setPayment] = useState<Payment>();
  const [health, setHealth] = useState<Health>();
  const [error, setError] = useState("");
  const [now, setNow] = useState(0);
  const [deadline, setDeadline] = useState(0);
  const [next, setNext] = useState(0);
  const [busy, setBusy] = useState(false);
  const [qrError, setQrError] = useState(false);
  const request = useRef<AbortController | null>(null);
  const delay = useRef(0);

  useEffect(() => {
    let active = true;
    Promise.all([api.payment(id), api.health()])
      .then(([result, config]) => {
        if (!active) return;
        const started = Date.now();
        setPayment(result);
        setHealth(config);
        setNow(started);
        setDeadline(started + config.poll_seconds * 1000);
        setNext(started + config.verify_interval * 1000);
      }).catch(() => { if (active) setError("load"); });
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => { active = false; clearInterval(timer); request.current?.abort(); };
  }, [id]);

  const verify = useCallback(async () => {
    if (!health || request.current || Date.now() < next) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    const base = health.verify_interval * 1000;
    try {
      const result = await api.verify(id, controller.signal);
      setPayment(current => current?.status === "PAID" ? current : result);
      setError("");
      delay.current = base;
    } catch (reason) {
      if (controller.signal.aborted) return;
      setError("verify");
      delay.current = Math.max(Math.min(60000, Math.max(delay.current, base) * 2),
        reason instanceof ApiError ? reason.retryAfter * 1000 : 0);
    } finally {
      request.current = null;
      if (!controller.signal.aborted) {
        setNext(Date.now() + delay.current);
        setBusy(false);
      }
    }
  }, [health, id, next]);

  const refresh = useCallback(async () => {
    const updated = await api.payment(id);
    setPayment(current => current?.payment_id === id ? updated : current);
    setError("");
  }, [id]);
  const sameMode = !!health?.configured && health.mode === payment?.mode;
  const live = usePaymentUpdates("bakong", id,
    sameMode && payment?.payment_id === id && canPoll(payment, deadline, now), refresh);
  useEffect(() => {
    if (live || !payment || !sameMode || busy || !canPoll(payment, deadline, Date.now())) return;
    if (next >= Math.min(deadline, Date.parse(payment.expires_at))) return;
    const timer = setTimeout(() => {
      if (canPoll(payment, deadline, Date.now())) void verify();
    }, Math.max(0, next - Date.now()));
    return () => clearTimeout(timer);
  }, [live, payment, sameMode, busy, deadline, next, verify]);

  const remaining = payment ? Math.max(0, Math.ceil((Date.parse(payment.expires_at) - now) / 1000)) : 0;
  const status = payment?.status === "PENDING" && !remaining ? "EXPIRED" : payment?.status;
  const activeQr = status === "PENDING" && sameMode;
  return <>
    <PageHeading title="ទូទាត់តាម KHQR" />
    <CheckoutSteps step={3} provider="BAKONG" />
    {error && <Notice>{error === "verify" ? <>
      មិនអាចផ្ទៀងផ្ទាត់ការទូទាត់បាននៅពេលនេះ។ សូមសាកល្បងផ្ទៀងផ្ទាត់ម្ដងទៀត។
      <span className="block" lang="en">We couldn’t check your payment right now. Please try again.</span>
    </> : "មិនអាចផ្ទុកព័ត៌មានការទូទាត់បាន។ សូមផ្ទុកទំព័រឡើងវិញ។"}</Notice>}
    {!payment && !error && <LoadingRows label="កំពុងផ្ទុកការទូទាត់…" />}
    {payment && status && <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Card className="rounded-[1.5rem] text-center">
        {activeQr && !qrError ? (
          <div className="khqr-ticket">
            <div className="khqr-brand" lang="en">KHQR</div>
            <div className="khqr-payee">
              {health?.merchant || payment.receiver_account}
              <strong>{money(payment.amount, payment.currency).replace(/\.00$/, "").replace(/^([៛$])/, "$1 ")}</strong>
            </div>
            <div className="khqr-code">
              <Image unoptimized src={payment.qr_image_url} width={400} height={400}
                alt="Bakong KHQR សម្រាប់ការទូទាត់នេះ" onError={() => setQrError(true)} />
              <span aria-hidden="true">{payment.currency === "USD" ? "$" : "៛"}</span>
            </div>
          </div>
        ) : <>
          <Badge lang="en"><QrCode aria-hidden="true" /> Bakong KHQR</Badge>
          <p className="my-2 amount text-3xl">{money(payment.amount, payment.currency)} <span className="text-base">{payment.currency}</span></p>
        </>}
        <div role="status"><StatusBadge status={status} /></div>
        {payment.mode === "mock" && <div className="mt-3"><Badge tone="warning" lang="en">MOCK PAYMENT</Badge></div>}
        {activeQr && <>
          {qrError && <Notice>មិនអាចផ្ទុក KHQR។ សូមផ្ទុកទំព័រឡើងវិញ។</Notice>}
          <p className="mt-4 text-sm text-subtle">ពេលនៅសល់ <span className="tabular-nums">{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}</span></p>
        </>}
      </Card>
      <div className="grid gap-4">
        <Card className="rounded-[1.5rem]">
          <dl className="grid gap-3 text-sm">
            <div><dt className="text-subtle">អ្នកទទួល</dt><dd className="wrap-anywhere font-semibold">{health?.merchant} · {payment.receiver_account}</dd></div>
            <div><dt className="text-subtle">លេខយោងការទូទាត់</dt><dd className="wrap-anywhere font-mono">{payment.payment_reference}</dd></div>
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">
            {isVerified(payment) && <Button asChild><Link href={`/success/${encodeURIComponent(payment.payment_reference)}`}>មើលលទ្ធផលជោគជ័យ</Link></Button>}
            {sameMode && ["PENDING", "EXPIRED"].includes(payment.status) &&
              <Button disabled={busy || now < next} onClick={() => void verify()}>
                {busy ? "កំពុងផ្ទៀងផ្ទាត់…" : "ផ្ទៀងផ្ទាត់ការទូទាត់"}
              </Button>}
            <Button variant="outline" asChild><Link href={`/checkout/${payment.order_id}`}>មើលការបញ្ជាទិញ</Link></Button>
          </div>
          {busy && <p role="status" lang="en" className="mt-3 text-sm text-subtle">Checking your payment…</p>}
          {status === "REVIEW_REQUIRED" && <Notice>ការទូទាត់កំពុងរង់ចាំការពិនិត្យ។ សូមទាក់ទងហាង ហើយផ្ដល់លេខយោង។</Notice>}
          {status === "EXPIRED" && <p className="mt-3 text-sm">បើអ្នកបានបង់រួច សូមផ្ទៀងផ្ទាត់ការទូទាត់ដដែល ឬទាក់ទងហាង។</p>}
          {status === "PENDING" && !sameMode && <Notice>ការទូទាត់នេះមិនអាចបន្តបានក្នុង environment បច្ចុប្បន្ន។</Notice>}
        </Card>
        {activeQr && payment.mode === "real" && <section className="rounded-xl border border-border px-5 py-4">
          <h2 className="display">របៀបស្កេន និងទូទាត់</h2>
          <p lang="en" className="mt-1 text-sm text-subtle">Awaiting payment. Scan the KHQR using your banking app.</p>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-base">
            <li>បើកកម្មវិធីធនាគារដែលគាំទ្រ KHQR។</li>
            <li>ស្កេន QR ដែលបង្ហាញលើទំព័រនេះ។</li>
            <li>ពិនិត្យឈ្មោះអ្នកទទួល និងចំនួនប្រាក់។</li>
            <li>បញ្ជាក់ការទូទាត់ក្នុងកម្មវិធីធនាគារ។</li>
            <li>ត្រឡប់មកទំព័រនេះ ដើម្បីមើលលទ្ធផល។</li>
          </ol>
        </section>}
      </div>
    </div>}
  </>;
}
