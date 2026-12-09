import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import { ProductPhoto } from "@/components/product-photo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Product } from "@/lib/api";
import { money } from "@/lib/payment";

export function StoreProductCard({ name, product, description, onAdd, heading: Heading = "h3" }: {
  name: string;
  product?: Product;
  description?: ReactNode;
  onAdd?: () => void;
  heading?: "h2" | "h3";
}) {
  return <Card className="group flex h-full flex-col rounded-[1.5rem] p-2.5 transition-shadow hover:shadow-md sm:p-2.5">
    <ProductPhoto name={name} url={product?.image_url} className="aspect-[4/3] rounded-[1.05rem]"
      sizes="(min-width: 1152px) 348px, (min-width: 1024px) 32vw, (min-width: 640px) 48vw, 92vw" />
    <div className="flex flex-1 flex-col items-start gap-2 px-3 pb-3 pt-3 sm:px-4">
      {product?.payment_provider === "STRIPE" && <Badge tone="warning" lang="en">Stripe Sandbox · TEST MODE</Badge>}
      <div className="flex w-full flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <Heading className="wrap-anywhere text-lg font-bold text-primary">
          {product ? <Link href={`/catalog/${product.id}`} className="underline-offset-4 hover:underline">{name}</Link> : name}
        </Heading>
        {product && <p className="amount shrink-0 text-primary" lang="en">
          {money(product.price, product.currency)} <span className="text-xs">{product.currency}</span>
        </p>}
      </div>
      {description && <p className="wrap-anywhere text-sm text-subtle">{description}</p>}
      <div className="mt-auto w-full pt-2">
        {onAdd ? <Button type="button" className="w-full" disabled={product?.available_stock === 0} onClick={onAdd} aria-label={`បន្ថែម ${name} ទៅកន្ត្រក`}>
          <Plus aria-hidden="true" /> {product?.available_stock === 0 ? "អស់ពីស្តុក" : "បន្ថែមទៅកន្ត្រក"}
        </Button> : <Button asChild variant="outline" className="w-full"><Link href="/catalog">
          មើលម៉ឺនុយ <ArrowUpRight aria-hidden="true" />
        </Link></Button>}
      </div>
    </div>
  </Card>;
}
