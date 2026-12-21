"use client";
import Image from "next/image";
import { useState } from "react";
import { CreditCard, QrCode } from "lucide-react";
import { localProductImage } from "@/lib/admin-products";
import { CoffeePhoto } from "@/components/shop-ui";

// Tile order in the four-column menu photo sheet.
const coffee = [
  "Iced Latte", "Americano", "Cappuccino", "Honey Oat Latte",
  "Coconut Cold Brew", "Salted Caramel Latte", "Vanilla Flat White", "Hazelnut Mocha",
  "Orange Espresso", "Maple Macchiato", "Cinnamon Cortado", "Brown Sugar Shakerato",
  "Pandan Coffee", "Hot latte",
];

const tea = [
  "Jasmine Peach Tea", "Lychee Green Tea", "Mango Matcha", "Lemongrass Lime Tea",
  "Passion Fruit Soda", "Strawberry Milk", "Iced Palm Sugar Cocoa", "Ginger Honey Tea",
  "Butterfly Pea Lemonade", "Watermelon Mint Cooler",
];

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
    const isTea = tea.includes(name);
    const tile = (isTea ? tea : coffee).indexOf(name);
    if (tile >= 0) {
      const x = (tile % 4) * 100 / 3;
      const y = Math.floor(tile / 4) * 100 / 3;
      return <div role="img" aria-label={name} className={`relative overflow-hidden ${className}`}>
        <div className={isTea ? "gm-tile gm-tea" : "gm-tile"} style={{ backgroundPosition: `${x}% ${y}%` }} />
      </div>;
    }
    return <CoffeePhoto product={name} className={className} sizes={sizes} />;
  }
  return <div className={`relative overflow-hidden bg-muted ${className}`}>
    <Image unoptimized fill src={source} alt={name} sizes={sizes} className="object-cover"
      onError={() => setFailedSource(source)} />
  </div>;
}
