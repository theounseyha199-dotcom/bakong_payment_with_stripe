"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, type Health, type Order, type Product } from "@/lib/api";
import { money, type Payment } from "@/lib/payment";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckoutSteps, LoadingRows, PageHeading } from "@/components/shop-ui";
import { Notice } from "@/components/notice";

export function Checkout({ id }: { id: string }) {
  const router = useRouter();
  const [data, setData] = useState<{ order: Order; health: Health; payment: Payment | null; products: Product[] }>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const generating = useRef(false);
  useEffect(() => {
    let active = true;
    Promise.all([api.order(id), api.health(), api.orderPayment(id)])
      .then(async ([order, health, payment]) => {
        const products = await api.products(order.currency).catch(() => []);
        if (active) setData({ order, health, payment, products });
      })
      .catch((reason) => { if (active) setError(reason.message); });
    return () => { active = false; };
  }, [id]);

  async function generate() {
    if (generating.current) return;
    generating.current = true;
    setBusy(true);
    setError("");
    try {
      const payment = await api.generate(id);
      router.push(`/payment/${payment.payment_id}`);
    } catch (reason) {
      setError((reason as Error).message);
      generating.current = false;
      setBusy(false);
    }
  }
  return <><PageHeading title="ពិនិត្យការបញ្ជាទិញ" /><CheckoutSteps step={2} />
    {error && <Notice>{error}</Notice>}
    {!data && !error && <LoadingRows label="កំពុងផ្ទុកការបញ្ជាទិញ…" />}
    {data?.order.payment_provider === "STRIPE" && <Card className="max-w-xl space-y-4">
      <p>Stripe Test Payment · SANDBOX</p><p className="amount">{money(data.order.total_amount, "USD")} USD</p>
      <Button asChild><Link href={`/stripe/${id}`}>បន្តទៅ Stripe Test Payment</Link></Button>
    </Card>}
    {data && data.order.payment_provider !== "STRIPE" && <Card className="max-w-2xl">
      {data.health.mode === "mock" && <p className="font-bold text-amber-800">MOCK PAYMENT</p>}
      <p className="mb-4 wrap-anywhere font-mono text-sm">{data.order.order_number}</p>
      <ul className="divide-y divide-border">{data.order.items.map((item) =>
        <li key={item.product_id} className="flex justify-between gap-4 py-3"><span>{data.products.find((product) => product.id === item.product_id)?.name ?? `#${item.product_id}`} × {item.quantity}</span><span className="amount">{money(item.unit_price, data.order.currency)}</span></li>)}</ul>
      <p className="mt-4 text-sm text-subtle">វិធីទូទាត់ · Bakong KHQR</p>
      <p className="my-6 amount text-xl">សរុប {money(data.order.total_amount, data.order.currency)} {data.order.currency}</p>
      {!data.health.configured && <Notice>Bakong មិនទាន់បានកំណត់រចនាសម្ព័ន្ធគ្រប់គ្រាន់។</Notice>}
      {data.payment && <Button asChild variant="outline"><Link href={`/payment/${data.payment.payment_id}`}>មើលស្ថានភាពការទូទាត់</Link></Button>}
      {(!data.payment || data.payment.status === "EXPIRED") && data.order.status === "PENDING" &&
        <Button className="ml-2" disabled={busy || !data.health.configured} onClick={generate}>{busy ? "កំពុងបង្កើត…" : "បន្តទៅការទូទាត់ KHQR"}</Button>}
    </Card>}
  </>;
}
