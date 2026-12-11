"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, PackageCheck, QrCode } from "lucide-react";
import { api, type Health, type Order, type Product } from "@/lib/api";
import { money, type Payment } from "@/lib/payment";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckoutSteps, LoadingRows, PageHeading } from "@/components/shop-ui";
import { Notice } from "@/components/notice";
import { OrderSummary } from "@/components/order-summary";
import { ProductPhoto } from "@/components/product-photo";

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
  const order = data?.order;
  const stripe = order?.payment_provider === "STRIPE";

  return <><PageHeading title="ពិនិត្យការបញ្ជាទិញ" description="ផ្ទៀងផ្ទាត់ផលិតផល និងចំនួនទឹកប្រាក់ មុនបន្តទៅការទូទាត់។" />
    <CheckoutSteps step={2} provider={order?.payment_provider} />
    {error && <Notice>{error}</Notice>}
    {!data && !error && <LoadingRows label="កំពុងផ្ទុកការបញ្ជាទិញ…" />}
    {data && order && <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <Card className="rounded-[1.5rem] p-4 sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-primary"><PackageCheck aria-hidden="true" className="size-5" /> បញ្ជីផលិតផល</h2>
        <p className="mb-4 wrap-anywhere font-mono text-sm text-subtle">{order.order_number}</p>
        <ul className="divide-y divide-border border-t border-border">{order.items.map((item) => {
          const product = data.products.find((entry) => entry.id === item.product_id);
          return <li key={item.product_id} className="flex flex-wrap items-center justify-between gap-3 py-3 last:pb-0">
            <div className="flex min-w-0 items-center gap-3">
              {product && <ProductPhoto name={product.name} url={product.image_url} className="size-12 shrink-0 rounded-lg" sizes="48px" />}
              <div className="min-w-0">
                <p className="wrap-anywhere font-semibold">{product?.name ?? (stripe ? "Stripe Test Payment" : `#${item.product_id}`)}</p>
                <p className="text-sm text-subtle">{money(item.unit_price, order.currency)} × {item.quantity}</p>
              </div>
            </div>
            <span className="amount">{money(item.subtotal, order.currency)}</span>
          </li>;
        })}</ul>
      </Card>
      <OrderSummary amount={money(order.total_amount, order.currency)} currency={order.currency} stripe={stripe} mock={order.payment_environment === "MOCK"}>
        <p lang="en">Payment environment · {order.payment_environment}</p>
        {stripe ? <Button asChild variant="gold"><Link href={`/stripe/${id}`}>បន្តទៅ Stripe Test Payment <ArrowRight aria-hidden="true" /></Link></Button> : <>
          {!data.health.configured && <Notice>Bakong មិនទាន់បានកំណត់រចនាសម្ព័ន្ធគ្រប់គ្រាន់។</Notice>}
          {(!data.payment || data.payment.status === "EXPIRED") && order.status === "PENDING" &&
            <Button variant="gold" disabled={busy || !data.health.configured} onClick={generate}><QrCode aria-hidden="true" />{busy ? "កំពុងបង្កើត…" : "បន្តទៅការទូទាត់ KHQR"}</Button>}
          {data.payment && <Button asChild variant="outline"><Link href={`/payment/${data.payment.payment_id}`}>មើលស្ថានភាពការទូទាត់</Link></Button>}
        </>}
      </OrderSummary>
    </div>}
  </>;
}
