"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { CartFeedback } from "@/components/cart-feedback";
import { StoreProductCard } from "@/components/store-product-card";
import { api, type Product } from "@/lib/api";
import { addToCart, readCart } from "@/lib/cart";
import type { Currency } from "@/lib/payment";

const drinks = ["Iced Latte", "Americano", "Cappuccino"];

export function FeaturedDrinks() {
  const [currency, setCurrency] = useState<Currency>();
  const [catalog, setCatalog] = useState<{ currency: Currency; products: Product[] }>();
  const [message, setMessage] = useState("");
  const [added, setAdded] = useState(false);
  const available = catalog?.currency === currency
    ? catalog?.products.filter((product) => product.payment_provider === "BAKONG")
    : undefined;

  useEffect(() => {
    const update = () => setCurrency(readCart().currency);
    update();
    window.addEventListener("coffee-cart-change", update);
    return () => window.removeEventListener("coffee-cart-change", update);
  }, []);

  useEffect(() => {
    if (!currency) return;
    let active = true;
    api.products(currency).then((products) => {
      if (active) setCatalog({ currency, products });
    }).catch(() => {
      if (active) setCatalog({ currency, products: [] });
    });
    return () => { active = false; };
  }, [currency]);

  function add(product: Product) {
    if (readCart().currency !== product.currency || catalog?.currency !== product.currency) {
      setAdded(false);
      setMessage("រូបិយប័ណ្ណកន្ត្រកបានផ្លាស់ប្តូរ។ សូមព្យាយាមម្ដងទៀត។");
      return;
    }
    try {
      const success = addToCart(product, catalog.products, product.currency);
      setAdded(success);
      setMessage(success
        ? `បានបន្ថែម ${product.name} ទៅកន្ត្រក។`
        : "ផលិតផល Stripe Sandbox ត្រូវទិញក្នុងការបញ្ជាទិញដាច់ដោយឡែក។");
    } catch {
      setAdded(false);
      setMessage("មិនអាចរក្សាទុកកន្ត្រកបាន។ សូមព្យាយាមម្ដងទៀត។");
    }
  }

  return <section data-scroll-reveal aria-labelledby="featured-drinks" className="my-7 grid gap-4 sm:my-9">
    <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1">
      <h2 id="featured-drinks" className="font-heading text-page font-bold text-primary">ជម្រើសពីម៉ឺនុយកាហ្វេ</h2>
      <Link href="/catalog" className="group inline-flex min-h-11 items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-primary hover:text-gold">
        មើលម៉ឺនុយទាំងអស់ <ArrowUpRight aria-hidden="true" className="size-4 transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" />
      </Link>
    </div>
    <CartFeedback message={message} success={added} />
    <ul className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
      {drinks.map((name) => {
        const product = available?.find((item) => item.name === name)
          ?? (name === "Iced Latte" ? available?.find((item) => item.name === "Hot latte") : undefined);
        const title = product?.name ?? name;
        return <li key={name}><StoreProductCard name={title} product={product} onAdd={product ? () => add(product) : undefined} /></li>;
      })}
    </ul>
  </section>;
}
