"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ShoppingBag, Trash2 } from "lucide-react";
import { ApiError, api, type Product } from "@/lib/api";
import { readCart, writeCart, type Cart } from "@/lib/cart";
import { formatMinor, money, toMinor } from "@/lib/payment";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ProductPhoto } from "@/components/product-photo";
import { CheckoutSteps, EmptyState, LoadingRows, PageHeading } from "@/components/shop-ui";
import { Notice } from "@/components/notice";
import { OrderSummary } from "@/components/order-summary";

export default function CartPage() {
  const router = useRouter();
  const [cart, setCart] = useState<Cart>();
  const [products, setProducts] = useState<Product[]>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  useEffect(() => {
    const saved = readCart();
    let active = true;
    api.products(saved.currency).then((items) => { if (active) { setCart(saved); setProducts(items); } })
      .catch((reason) => { if (active) setError(reason.message); });
    return () => { active = false; };
  }, []);

  async function submit() {
    if (!cart || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const order = await api.createOrder(cart.currency, cart.items);
      try { writeCart({ ...cart, items: [] }); } catch { /* Order is already created. */ }
      router.push(`/checkout/${order.id}`);
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) router.push("/login");
      else setError((reason as Error).message);
      submitting.current = false;
      setBusy(false);
    }
  }

  const rows = cart?.items.map((item) => ({ ...item, product: products?.find((product) => product.id === item.product_id) })) ?? [];
  const stripe = rows.some((row) => row.product?.payment_provider === "STRIPE");
  const unavailable = rows.some((row) => !row.product || (row.product.available_stock ?? 20) < row.quantity) || (stripe && (rows.length !== 1 || rows[0].quantity !== 1));
  const total = rows.reduce((sum, row) => sum + (row.product ? toMinor(row.product.price, row.product.currency) * BigInt(row.quantity) : 0n), 0n);
  function updateQuantity(id: number, quantity: number) {
    if (!cart || submitting.current) return;
    const updated = { ...cart, items: cart.items.flatMap((item) =>
      item.product_id === id ? (quantity ? [{ ...item, quantity }] : []) : [item]) };
    try { writeCart(updated); setCart(updated); } catch { setError("មិនអាចកែប្រែកន្ត្រកបាន។"); }
  }

  return <><PageHeading title="កន្ត្រកទំនិញ" description="ពិនិត្យផលិតផល និងចំនួន មុនបន្តទៅការទូទាត់។" /><CheckoutSteps step={1} provider={rows.length ? (stripe ? "STRIPE" : "BAKONG") : undefined} />
    {error && <Notice>{error}</Notice>}
    {(!cart || !products) && !error && <LoadingRows label="កំពុងផ្ទុកកន្ត្រក…" />}
    {cart && products && (rows.length === 0 ? <EmptyState message="កន្ត្រកទំនិញនៅទទេ។" toMenu /> : (
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <Card className="rounded-[1.5rem] p-4 sm:p-6">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-primary"><ShoppingBag aria-hidden="true" className="size-5" /> ផលិតផលក្នុងកន្ត្រក</h2>
          <ul className="divide-y divide-border border-t border-border">
          {rows.map((row) => <li className="grid gap-3 py-4 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto]" key={row.product_id}>
            <div className="flex min-w-0 items-center gap-3">
              {row.product && <ProductPhoto name={row.product.name} url={row.product.image_url} className="size-16 shrink-0 rounded-xl sm:size-20" sizes="80px" />}
              <div className="min-w-0">
                <h3 className="wrap-anywhere text-base font-semibold">{row.product ? <Link href={`/catalog/${row.product.id}`} className="underline-offset-4 hover:underline">{row.product.name}</Link> : "ផលិតផលលែងមាន"}</h3>
                {row.product && <p className="amount text-sm text-subtle">{money(row.product.price, cart.currency)} {cart.currency} / មួយ</p>}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end sm:gap-4">
              <label className="flex items-center gap-2 text-sm">ចំនួន <select disabled={busy} className="field"
                value={row.quantity} onChange={(event) => updateQuantity(row.product_id, Number(event.target.value))}>
                {Array.from({ length: row.product?.payment_provider === "STRIPE" ? 1 : 20 }, (_, index) => <option key={index + 1}>{index + 1}</option>)}
              </select></label>
              {row.product && <strong className="amount wrap-anywhere">{formatMinor(toMinor(row.product.price, cart.currency) * BigInt(row.quantity), cart.currency)}</strong>}
              <Button type="button" variant="ghost" disabled={busy} className="size-11 p-0"
                aria-label={`លុប ${row.product?.name ?? "ផលិតផល"}`} onClick={() => updateQuantity(row.product_id, 0)}><Trash2 aria-hidden="true" /></Button>
            </div>
          </li>)}
          </ul>
        </Card>
        <div className="lg:sticky lg:top-24">
          <OrderSummary amount={formatMinor(total, cart.currency)} currency={cart.currency} stripe={stripe}>
            <Button variant="gold" disabled={busy || unavailable} onClick={submit}>{busy ? "កំពុងបង្កើត…" : "បន្តទៅ Checkout"} <ArrowRight aria-hidden="true" /></Button>
            <Button asChild variant="ghost"><Link href="/catalog"><ArrowLeft aria-hidden="true" /> បន្តទិញ / ប្តូររូបិយប័ណ្ណ</Link></Button>
            {unavailable && <p className="text-sm text-subtle">សូមពិនិត្យផលិតផលក្នុងកន្ត្រក មុនបន្តទៅ Checkout។</p>}
          </OrderSummary>
        </div>
      </div>
    ))}
  </>;
}
