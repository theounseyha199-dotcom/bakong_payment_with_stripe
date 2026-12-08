import { Suspense } from "react";
import { connection } from "next/server";
import type { Product } from "@/lib/api";
import { money } from "@/lib/payment";
import { ProductPhoto } from "@/components/product-photo";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CoffeePhoto } from "@/components/shop-ui";

async function Featured() {
  await connection();
  const backend = process.env.BAKONG_BACKEND_URL || "http://127.0.0.1:8001";
  const response = await fetch(`${backend}/api/v1/products?currency=USD`, {
    cache: "no-store", signal: AbortSignal.timeout(3000),
  }).catch(() => null);
  const products: Product[] = response?.ok ? await response.json().catch(() => []) : [];
  const drinks = products.filter((p) => p.payment_provider === "BAKONG" && p.name !== "KHQR Test Payment").slice(0, 3);
  if (!drinks.length) return <p className="text-subtle">មើលម៉ឺនុយសម្រាប់មុខទំនិញ និងតម្លៃបច្ចុប្បន្ន។</p>;
  return <ul className="grid gap-4 sm:grid-cols-3 sm:gap-5">
    {drinks.map((product) => <li key={product.id} className="overflow-hidden rounded-xl border border-border bg-card">
      <ProductPhoto name={product.name} url={product.image_url} className="aspect-[4/3]" />
      <div className="space-y-1 p-4">
        <Link href={`/catalog/${product.id}`} className="font-semibold text-primary underline underline-offset-4">{product.name}</Link>
        <p className="text-sm text-subtle">{product.description}</p>
        <p className="amount">{money(product.price, product.currency)}</p>
      </div>
    </li>)}
  </ul>;
}

export default function Home() {
  return <>
    <section className="grid overflow-hidden rounded-[1.75rem] bg-hero text-hero-foreground md:grid-cols-[.9fr_1.1fr]">
      <div className="flex flex-col items-start justify-center px-6 py-10 sm:px-10 md:py-14 lg:px-14">
        <p className="mb-3 text-sm font-semibold text-[#f3dfbd]" lang="en">GM Coffee</p>
        <h1 className="max-w-sm text-[clamp(2.25rem,5vw,4rem)] font-semibold leading-[1.4]">កាហ្វេដែលអ្នកចូលចិត្ត</h1>
        <p className="mb-7 mt-4 max-w-xs text-base text-[#e7dfd0]">ជ្រើសរើសពីម៉ឺនុយ ហើយទូទាត់តាម Bakong KHQR ជា USD ឬ KHR។</p>
        <Button asChild className="gap-4 rounded-full bg-[#f3dfbd] px-6 text-[#173d32] hover:bg-white">
          <Link href="/catalog">មើលម៉ឺនុយ <span aria-hidden="true">↗</span></Link>
        </Button>
      </div>
      <CoffeePhoto priority className="aspect-[3/2] md:aspect-auto md:min-h-[26rem]" sizes="(min-width: 1152px) 608px, (min-width: 768px) 55vw, 100vw" />
    </section>
    <section aria-labelledby="featured-drinks" className="my-10 sm:my-14">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-5 gap-y-1">
        <h2 id="featured-drinks" className="text-page">ជម្រើសកាហ្វេ</h2>
        <Link href="/catalog" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline">
          មើលម៉ឺនុយទាំងអស់ <span aria-hidden="true">↗</span>
        </Link>
      </div>
      <Suspense fallback={<p role="status">កំពុងផ្ទុកមុខទំនិញ…</p>}><Featured /></Suspense>
    </section>
    <section aria-labelledby="khqr-payment" className="rounded-2xl border border-border bg-card px-6 py-6 sm:flex sm:items-center sm:justify-between sm:gap-8 sm:px-8">
      <div>
        <h2 id="khqr-payment" className="display">ទូទាត់តាម Bakong KHQR</h2>
        <p className="mt-1 max-w-xl text-subtle">សាកល្បង Bakong KHQR ក្នុង Mock Mode និង Stripe ក្នុង Sandbox។ ការបង្ហាញនេះមិនគិតប្រាក់ពិតទេ។</p>
      </div>
      <p className="amount mt-3 shrink-0 text-sm text-primary sm:mt-0" lang="en">USD / KHR</p>
    </section>
  </>;
}
