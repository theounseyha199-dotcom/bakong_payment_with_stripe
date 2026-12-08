import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/notice";
import { ProductPhoto } from "@/components/product-photo";
import { PageHeading } from "@/components/shop-ui";
import type { Product } from "@/lib/api";
import { AddProduct } from "@/components/add-product";
import { money } from "@/lib/payment";

export default async function ProductDetails({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[1-9][0-9]{0,9}$/.test(id)) notFound();
  const backend = process.env.BAKONG_BACKEND_URL || "http://127.0.0.1:8001";
  const response = await fetch(`${backend}/api/v1/products/${id}`, {
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  if (response?.status === 404) notFound();
  if (!response?.ok) return <>
    <PageHeading title="ព័ត៌មានផលិតផល" />
    <Notice>មិនអាចផ្ទុកព័ត៌មានឥឡូវនេះ · Product temporarily unavailable.</Notice>
    <Button asChild variant="outline"><Link href="/catalog">ត្រឡប់ទៅ Menu</Link></Button>
  </>;
  const product: Product = await response.json();
  return <>
    <PageHeading title={product.name} />
    <Card className="grid gap-5 md:grid-cols-2">
      <ProductPhoto name={product.name} url={product.image_url} className="aspect-[3/2] rounded-xl" sizes="(min-width: 768px) 45vw, 92vw" />
      <div className="min-w-0 space-y-4">
        <p>{product.description}</p>
        <p className="amount text-2xl">{money(product.price, product.currency)} {product.currency}</p>
        <p>{product.payment_provider === "STRIPE"
          ? "Stripe Sandbox · Test payment — no real money will be charged." : "Bakong KHQR"}</p>
        <AddProduct product={product} quantities /><Button variant="outline" asChild><Link href="/catalog">ត្រឡប់ទៅ Menu</Link></Button>
      </div>
    </Card>
  </>;
}
