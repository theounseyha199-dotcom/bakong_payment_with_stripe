"use client";
import Image from "next/image";
import { useState } from "react";
import { CreditCard, QrCode } from "lucide-react";
import { localProductImage } from "@/lib/admin-products";
import { CoffeePhoto } from "@/components/shop-ui";

export function ProductPhoto({ name, url, className, sizes }: {
  name: string;
  url?: string | null;
  className: string;
  sizes?: string;
}) {
  const source = localProductImage(url);
  const [failedSource, setFailedSource] = useState<string | null>(null);
  if (!source || source === failedSource) {
    if (name === "KHQR Test Payment" || name === "Stripe Test Payment") {
      const Icon = name === "Stripe Test Payment" ? CreditCard : QrCode;
      return <div className={`grid place-items-center bg-sage text-primary ${className}`}>
        <Icon aria-hidden="true" className="h-auto w-1/4 min-w-5 max-w-16" strokeWidth={1.5} />
      </div>;
    }
    return <CoffeePhoto product={name} className={className} sizes={sizes} />;
  }
  return <div className={`relative overflow-hidden bg-muted ${className}`}>
    <Image unoptimized fill src={source} alt={name} sizes={sizes} className="object-cover"
      onError={() => setFailedSource(source)} />
  </div>;
}
