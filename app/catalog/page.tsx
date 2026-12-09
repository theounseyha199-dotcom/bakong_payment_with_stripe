"use client";
import { useEffect, useState } from "react";
import { Coffee } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StoreProductCard } from "@/components/store-product-card";
import { CartFeedback } from "@/components/cart-feedback";
import { EmptyState, LoadingRows } from "@/components/shop-ui";
import { Notice } from "@/components/notice";
import { api, type Product } from "@/lib/api";
import { addToCart, readCart } from "@/lib/cart";
import type { Currency } from "@/lib/payment";

export default function Catalog() {
  const [currency, setCurrency] = useState<Currency>("USD");
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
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
    setAdded("");
    try {
      const count = readCart().items.find((line) => line.product_id === product.id)?.quantity ?? 0;
      if (product.available_stock !== undefined && product.available_stock <= count) {
        setCartError("ស្តុកមិនគ្រប់គ្រាន់។");
        return;
      }
      if (!addToCart(product, products, currency)) {
        setCartError("ផលិតផល Stripe Sandbox ត្រូវទិញក្នុងការបញ្ជាទិញដាច់ដោយឡែក។ សូមកែសម្រួលកន្ត្រក។");
        return;
      }
      setAdded(product.name);
    } catch { setError("មិនអាចរក្សាទុកកន្ត្រកក្នុង browser បាន។"); }
  }

  const query = search.trim().toLocaleLowerCase();
  const filtered = products.filter((product) =>
    (!inStockOnly || (product.available_stock ?? 0) > 0)
    && (!query || `${product.name} ${product.description}`.toLocaleLowerCase().includes(query)));

  return <>
    <div className="mb-7 flex flex-wrap items-end justify-between gap-5 rounded-[2rem] bg-sage px-6 py-7 text-primary sm:px-9 sm:py-9">
      <div className="grid gap-1">
        <h1 className="flex flex-wrap items-center gap-3 text-[clamp(2rem,4vw,3rem)] leading-[1.5]"><Coffee aria-hidden="true" className="size-8" /> ម៉ឺនុយកាហ្វេ</h1>
        <p className="text-subtle">ជ្រើសរូបិយប័ណ្ណ និងបន្ថែមផលិតផលទៅកន្ត្រក។</p>
      </div>
      <div className="inline-flex gap-1 rounded-full bg-card p-1" role="group" aria-label="រូបិយប័ណ្ណ">
        {(["USD", "KHR"] as const).map((code) => <Button key={code} aria-pressed={code === currency}
          className="rounded-full px-4" lang="en"
          variant={currency === code ? "default" : "outline"} onClick={() => {
            if (code !== currency) { setLoading(true); setError(""); setAdded(""); setCartError(""); setCurrency(code); }
          }}>{code}</Button>)}
      </div>
    </div>
    <div className="mb-5 flex flex-wrap items-end gap-4">
      <label className="grid gap-1">
        ស្វែងរកក្នុងម៉ឺនុយ
        <input type="search" className="field" value={search} onChange={(event) => setSearch(event.target.value)} />
      </label>
      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" checked={inStockOnly} onChange={(event) => setInStockOnly(event.target.checked)} />
        មានក្នុងស្តុក
      </label>
    </div>
    {error && <Notice>{error}</Notice>}
    <div className={added || cartError ? "mb-5" : undefined}>
      <CartFeedback message={cartError || (added ? `បានបន្ថែម ${added}។` : "")} success={!!added} />
    </div>
    {loading ? <LoadingRows label="កំពុងផ្ទុកម៉ឺនុយ…" grid /> : !error && (filtered.length === 0 ? <EmptyState message="មិនមានផលិតផលសម្រាប់រូបិយប័ណ្ណនេះទេ។" /> : <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {filtered.map((product) => <li key={product.id}>
        <StoreProductCard heading="h2" name={product.name} description={product.description} product={product} onAdd={() => add(product)} />
      </li>)}
    </ul>)}
  </>;
}
