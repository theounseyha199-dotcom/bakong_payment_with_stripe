import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CreditCard, QrCode } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/notice";
import { ProductPhoto } from "@/components/product-photo";
import { ProductPurchase } from "@/components/product-purchase";
import { PageHeading } from "@/components/shop-ui";
import type { Product } from "@/lib/api";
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
    <nav aria-label="ទីតាំងទំព័រ" className="mb-4 text-sm">
      <Link href="/catalog" className="inline-flex min-h-11 items-center gap-2 font-medium text-primary underline-offset-4 hover:underline"><ArrowLeft aria-hidden="true" className="size-4" /> ត្រឡប់ទៅម៉ឺនុយ</Link>
    </nav>
    <Card className="grid gap-5 rounded-[1.75rem] p-3 sm:p-4 md:grid-cols-2 md:gap-7">
      <ProductPhoto name={product.name} url={product.image_url} className="aspect-square rounded-[1.2rem]" sizes="(min-width: 1152px) 530px, (min-width: 768px) 45vw, 92vw" />
      <div className="grid min-w-0 content-center justify-items-start gap-3 px-3 pb-4 md:px-4 md:py-6 lg:px-7">
        {product.payment_provider === "STRIPE"
          ? <Badge tone="warning" lang="en"><CreditCard aria-hidden="true" /> Stripe Sandbox · TEST MODE</Badge>
          : <Badge lang="en"><QrCode aria-hidden="true" /> Bakong KHQR</Badge>}
        <h1 className="wrap-anywhere font-bold text-primary">{product.name}</h1>
        <p className="wrap-anywhere text-subtle">{product.description}</p>
        {product.payment_provider === "STRIPE" && <p lang="en" className="text-sm text-subtle">Test payment. No real money will be charged.</p>}
        <p className="amount w-full border-y border-border py-3 text-3xl text-primary" lang="en">
          {money(product.price, product.currency)} <span className="text-sm">{product.currency}</span>
        </p>
        <ProductPurchase product={product} />
      </div>
    </Card>
  </>;
}
