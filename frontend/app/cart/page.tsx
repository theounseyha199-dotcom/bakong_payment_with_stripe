"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, type Product } from "@/lib/api";
import { readCart, writeCart, type Cart } from "@/lib/cart";
import { formatMinor, money, toMinor } from "@/lib/payment";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ProductPhoto } from "@/components/product-photo";
import { CheckoutSteps, EmptyState, LoadingRows, PageHeading } from "@/components/shop-ui";
import { Notice } from "@/components/notice";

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
      setError((reason as Error).message);
      submitting.current = false;
      setBusy(false);
    }
  }

  const rows = cart?.items.map((item) => ({ ...item, product: products?.find((product) => product.id === item.product_id) })) ?? [];
  const stripe = rows.some((row) => row.product?.payment_provider === "STRIPE");
  const unavailable = rows.some((row) => !row.product) || (stripe && (rows.length !== 1 || rows[0].quantity !== 1));
  const total = rows.reduce((sum, row) => sum + (row.product ? toMinor(row.product.price, row.product.currency) * BigInt(row.quantity) : 0n), 0n);
  function updateQuantity(id: number, quantity: number) {
    if (!cart || submitting.current) return;
    const updated = { ...cart, items: cart.items.flatMap((item) =>
      item.product_id === id ? (quantity ? [{ ...item, quantity }] : []) : [item]) };
    try { writeCart(updated); setCart(updated); } catch { setError("មិនអាចកែប្រែកន្ត្រកបាន។"); }
  }

  return <><PageHeading title="កន្ត្រកទំនិញ" /><CheckoutSteps step={1} />
    {error && <Notice>{error}</Notice>}
    {(!cart || !products) && !error && <LoadingRows label="កំពុងផ្ទុកកន្ត្រក…" />}
    {cart && products && (rows.length === 0 ? <EmptyState message="កន្ត្រកទំនិញនៅទទេ។" toMenu /> : (
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_22rem]">
        <Card className="divide-y divide-border">
          {rows.map((row) => <div className="grid gap-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-[1fr_auto]" key={row.product_id}>
            <div className="flex min-w-0 items-start gap-3">
              {row.product && <ProductPhoto name={row.product.name} url={row.product.image_url} className="size-16 shrink-0 rounded-lg" sizes="64px" />}
              <div className="min-w-0">
                <h2 className="text-base font-semibold">{row.product?.name ?? "ផលិតផលលែងមាន"}</h2>
                {row.product && <p className="amount text-sm text-subtle">{money(row.product.price, cart.currency)} {cart.currency} / មួយ</p>}
                <button disabled={busy} className="min-h-11 text-sm text-[#752f22] underline underline-offset-4"
                  aria-label={`លុប ${row.product?.name ?? "ផលិតផល"}`} onClick={() => updateQuantity(row.product_id, 0)}>លុប</button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <label className="text-sm">ចំនួន <select disabled={busy} className="field ml-1"
                value={row.quantity} onChange={(event) => updateQuantity(row.product_id, Number(event.target.value))}>
                {Array.from({ length: row.product?.payment_provider === "STRIPE" ? 1 : 20 }, (_, index) => <option key={index + 1}>{index + 1}</option>)}
              </select></label>
              {row.product && <strong className="amount">{formatMinor(toMinor(row.product.price, cart.currency) * BigInt(row.quantity), cart.currency)}</strong>}
            </div>
          </div>)}
        </Card>
        <Card className="lg:sticky lg:top-24">
          <h2 className="display">សង្ខេបការបញ្ជាទិញ</h2>
          <p className="mt-3 text-sm text-subtle">រូបិយប័ណ្ណ {cart.currency} · {stripe ? "Stripe Sandbox · TEST MODE" : "Bakong KHQR"}</p>
          <p className="my-4 border-y border-border py-3 amount text-xl">សរុប {formatMinor(total, cart.currency)}</p>
          <Button className="w-full" disabled={busy || unavailable} onClick={submit}>{busy ? "កំពុងបង្កើត…" : "បន្តទៅ Checkout"}</Button>
          <Link className="mt-3 inline-flex min-h-11 items-center text-sm underline underline-offset-4" href="/catalog">បន្តទិញ / ប្តូររូបិយប័ណ្ណ</Link>
        </Card>
      </div>
    ))}
  </>;
}
