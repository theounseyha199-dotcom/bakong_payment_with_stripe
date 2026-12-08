"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProductPhoto } from "@/components/product-photo";
import { EmptyState, LoadingRows, PageHeading } from "@/components/shop-ui";
import { Notice } from "@/components/notice";
import { api, type Product } from "@/lib/api";
import { readCart, writeCart } from "@/lib/cart";
import { money, type Currency } from "@/lib/payment";

export default function Catalog() {
  const [currency, setCurrency] = useState<Currency>("USD");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cartError, setCartError] = useState("");
  const [added, setAdded] = useState("");
  useEffect(() => {
    let active = true;
    api.products(currency).then((items) => { if (active) setProducts(items); })
      .catch((reason) => { if (active) setError(reason.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [currency]);

  function add(product: Product) {
    setCartError("");
    try {
      const saved = readCart();
      const items = saved.currency === currency ? saved.items : [];
      const hasStripe = items.some((item) => products.some((entry) => entry.id === item.product_id && entry.payment_provider === "STRIPE"));
      if ((product.payment_provider === "STRIPE" && items.some((item) => item.product_id !== product.id))
        || (product.payment_provider !== "STRIPE" && hasStripe)) {
        setCartError("ផលិតផល Stripe Sandbox ត្រូវទិញក្នុងការបញ្ជាទិញដាច់ដោយឡែក។ សូមកែសម្រួលកន្ត្រក។");
        return;
      }
      const quantity = product.payment_provider === "STRIPE" ? 1 :
        Math.min(20, (items.find((item) => item.product_id === product.id)?.quantity ?? 0) + 1);
      writeCart({ currency, items: [...items.filter((item) => item.product_id !== product.id),
        { product_id: product.id, quantity }] });
      setAdded(product.name);
    } catch { setError("មិនអាចរក្សាទុកកន្ត្រកក្នុង browser បាន។"); }
  }

  return <>
    <div className="mb-4 flex flex-wrap items-start justify-between gap-5">
      <PageHeading title="ម៉ឺនុយកាហ្វេ" description="ជ្រើសរូបិយប័ណ្ណ និងបន្ថែមផលិតផលទៅកន្ត្រក។" />
      <div className="flex gap-2" aria-label="រូបិយប័ណ្ណ">
        {(["USD", "KHR"] as const).map((code) => <Button key={code} aria-pressed={code === currency}
          variant={currency === code ? "default" : "outline"} onClick={() => {
            if (code !== currency) { setLoading(true); setError(""); setAdded(""); setCurrency(code); }
          }}>{code}</Button>)}
      </div>
    </div>
    {error && <Notice>{error}</Notice>}
    {cartError && <Notice>{cartError} <Link href="/cart" className="underline">មើលកន្ត្រក</Link></Notice>}
    {added && <p className="mb-5" role="status">បានបន្ថែម {added}។ <Link className="underline" href="/cart">មើលកន្ត្រក</Link></p>}
    {loading ? <LoadingRows label="កំពុងផ្ទុកម៉ឺនុយ…" grid /> : !error && (products.length === 0 ? <EmptyState message="មិនមានផលិតផលសម្រាប់រូបិយប័ណ្ណនេះទេ។" /> : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {products.map((product) => <Card key={product.id} className="flex flex-col overflow-hidden p-0 sm:p-0">
        <ProductPhoto name={product.name} url={product.image_url} className="aspect-[3/2]" />
        <div className="flex flex-1 flex-col gap-3 p-5">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
            <h2 className="display"><Link href={`/catalog/${product.id}`} className="hover:underline">{product.name}</Link></h2>
            {product.payment_provider === "STRIPE" && <p className="text-sm font-semibold text-amber-800">Stripe Sandbox · TEST MODE</p>}
            <strong className="amount whitespace-nowrap text-primary">{money(product.price, currency)} <span className="text-xs">{currency}</span></strong>
          </div>
          <p className="flex-1 text-base text-subtle">{product.description}</p>
          <p className="text-sm font-medium text-primary">✓ មានលក់</p>
          <Button className="w-full" variant="outline" onClick={() => add(product)}>បន្ថែមទៅកន្ត្រក</Button>
        </div>
      </Card>)}
    </div>)}
  </>;
}
