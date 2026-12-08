"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { readCart } from "@/lib/cart";
import { ThemeSelector } from "@/components/theme-selector";

const customer = [["/", "ទំព័រដើម"], ["/catalog", "ម៉ឺនុយ"], ["/history", "ប្រវត្តិទូទាត់"]];
const admin = [["/admin", "ទិដ្ឋភាពទូទៅ"], ["/admin/products", "ទំនិញ"], ["/admin/stripe", "Stripe Sandbox"]];

export function SiteHeader() {
  const path = usePathname();
  const isAdmin = path.startsWith("/admin");
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const update = () => setCount(readCart().items.reduce((sum, item) => sum + item.quantity, 0));
    update();
    window.addEventListener("coffee-cart-change", update);
    return () => window.removeEventListener("coffee-cart-change", update);
  }, []);
  return <header className={`sticky top-0 z-30 border-b border-border ${isAdmin ? "bg-muted" : "bg-card"}`}
    onKeyDown={(e) => { if (open && e.key === "Escape") { setOpen(false); toggle.current?.focus(); } }}>
    <nav aria-label={isAdmin ? "Admin navigation" : "ម៉ឺនុយមេ"} className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 px-3 py-2 sm:gap-x-4 sm:px-6">
      <Link href="/" className="mr-auto flex min-h-11 items-center gap-2 font-bold text-primary">
        <Image src="/images/logo.png" alt="" width={40} height={40} className="size-9 rounded-sm bg-white object-contain" />
        <span lang="en" className="hidden sm:inline">GM Coffee{isAdmin ? " Admin" : ""}</span>
        <span className="sr-only sm:hidden" lang="en">GM Coffee</span>
      </Link>
      <div id="site-links" className={`order-last w-full flex-col gap-1 pt-2 md:order-none md:w-auto md:flex-row md:pt-0 ${open ? (isAdmin ? "flex md:hidden" : "flex") : (isAdmin ? "hidden" : "hidden md:flex")}`}>
        {(isAdmin ? admin : customer).map(([href, label]) => {
          const active = path === href || (href !== "/" && href !== "/admin" && path.startsWith(href + "/"));
          return <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined}
            className={`flex min-h-11 items-center rounded-md px-3 text-nav font-semibold hover:bg-muted ${active ? "bg-muted text-primary underline underline-offset-4" : ""}`}>{label}</Link>;
        })}
      </div>
      <ThemeSelector />
      {!isAdmin && <Link href="/cart" className="inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-primary" aria-label={`កន្ត្រក · ${count} items`}>
        <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2 3h3l2 12h13l2-8H6m3 13h.01M19 20h.01" strokeLinecap="round"/></svg>
        <span className="text-sm tabular-nums">{count}</span>
      </Link>}
      <button ref={toggle} className="min-h-11 min-w-11 rounded-md bg-muted md:hidden" aria-label="បើក ឬបិទម៉ឺនុយ"
        aria-expanded={open} aria-controls="site-links" onClick={() => setOpen(!open)}><span aria-hidden="true">{open ? "×" : "☰"}</span></button>
    </nav>
  </header>;
}
