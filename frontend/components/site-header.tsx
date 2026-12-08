"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { readCart } from "@/lib/cart";

const links = [
  { path: "/", label: "ទំព័រដើម" },
  { path: "/catalog", label: "ម៉ឺនុយ" },
  { path: "/cart", label: "កន្ត្រក" },
  { path: "/history", label: "ប្រវត្តិទូទាត់" },
];

export function SiteHeader() {
  const path = usePathname();
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const update = () => setCount(readCart().items.reduce((sum, item) => sum + item.quantity, 0));
    update();
    window.addEventListener("coffee-cart-change", update);
    return () => window.removeEventListener("coffee-cart-change", update);
  }, []);
  return <header className="border-b border-border bg-card">
    <nav aria-label="ម៉ឺនុយមេ" className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-5 px-4 py-3 sm:px-6">
      <Link href="/" className="flex min-h-11 items-center gap-2 font-semibold text-primary">
        <Image src="/images/logo.png" alt="" width={36} height={36} className="size-9 shrink-0 object-contain" />
        <span lang="en">GM Coffee</span>
      </Link>
      <button className="field md:hidden" aria-expanded={open} aria-controls="customer-nav" onClick={() => setOpen(!open)}>ម៉ឺនុយ</button>
      <div id="customer-nav" className={`${open ? "flex" : "hidden"} w-full flex-wrap gap-1 pt-3 md:flex md:w-auto md:pt-0`}>
        {links.map(({ path: href, label }) => (
          <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={path === href ? "page" : undefined}
            className={`flex min-h-11 items-center gap-2 rounded-lg px-3 text-nav font-semibold hover:bg-muted ${path === href ? "bg-muted text-primary" : ""}`}>
            {label}{href === "/cart" && <span className="rounded-full bg-primary px-2 text-xs leading-6 text-white">{count}</span>}
          </Link>
        ))}
      </div>
    </nav>
  </header>;
}
