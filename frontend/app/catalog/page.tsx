"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProductPhoto } from "@/components/product-photo";
import { EmptyState, LoadingRows, PageHeading } from "@/components/shop-ui";
import { Notice } from "@/components/notice";
import { api, type Product } from "@/lib/api";
import { AddProduct } from "@/components/add-product";
import { money, type Currency } from "@/lib/payment";

export default function Catalog() {
  const [currency, setCurrency] = useState<Currency>("USD");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [revision, refresh] = useState(0);
  const visible = products.filter((product) =>
    (product.name + " " + product.description).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  useEffect(() => {
    let active = true;
    api.products(currency).then((items) => { if (active) setProducts(items); })
      .catch((reason) => { if (active) setError(reason.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [currency, revision]);

  return <>
    <div className="mb-6 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 rounded-2xl border border-border bg-card px-5 py-4 sm:px-7 [&>div:first-child]:mb-0">
      <PageHeading title="ម៉ឺនុយកាហ្វេ" description="ជ្រើសរូបិយប័ណ្ណ និងបន្ថែមផលិតផលទៅកន្ត្រក។" />
      <div className="inline-flex gap-1 rounded-full bg-muted p-1" role="group" aria-label="រូបិយប័ណ្ណ">
        {(["USD", "KHR"] as const).map((code) => <Button key={code} aria-pressed={code === currency} className="rounded-full"
          variant={currency === code ? "default" : "outline"} onClick={() => {
            if (code !== currency) { setLoading(true); setError(""); setCurrency(code); }
          }}>{code}</Button>)}
      </div>
    </div>
    <label className="mb-4 block max-w-md">ស្វែងរកក្នុងម៉ឺនុយ
      <input type="search" className="field mt-1 w-full" value={query} onChange={(e) => setQuery(e.target.value)} />
    </label>
    {!loading && !error && <p className="mb-4 text-sm text-subtle" role="status">{visible.length} មុខទំនិញ</p>}
    {error && <Notice>មិនអាចផ្ទុកម៉ឺនុយ។ <button className="min-h-11 underline" onClick={() => { setError(""); setLoading(true); refresh(revision+1); }}>សាកល្បងម្តងទៀត</button></Notice>}
    {loading ? <LoadingRows label="កំពុងផ្ទុកម៉ឺនុយ…" grid /> : !error && (visible.length === 0 ? <EmptyState message="រកមិនឃើញមុខទំនិញ។ សូមប្ដូរពាក្យស្វែងរក ឬរូបិយប័ណ្ណ។" /> : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {visible.map((product) => <Card key={product.id} className="flex flex-col overflow-hidden p-0 transition-shadow hover:shadow-md sm:p-0">
        <ProductPhoto name={product.name} url={product.image_url} className="aspect-[3/2]" />
        <div className="flex flex-1 flex-col gap-3 p-5">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
            <h2 className="display"><Link href={`/catalog/${product.id}`} className="hover:underline">{product.name}</Link></h2>
            {product.payment_provider === "STRIPE" && <p className="text-sm font-semibold text-warning">Stripe Sandbox · TEST MODE</p>}
            <strong className="amount whitespace-nowrap text-primary">{money(product.price, currency)} <span className="text-xs">{currency}</span></strong>
          </div>
          <p className="flex-1 text-base text-subtle">{product.description}</p>
          <p className="text-sm font-medium text-primary">✓ មានលក់</p>
          <AddProduct product={product} products={products} />
        </div>
      </Card>)}
    </div>)}
  </>;
}
