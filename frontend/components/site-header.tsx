"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Menu, Moon, ShoppingBag, Sun, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { readCart } from "@/lib/cart";

const links = [
  { path: "/", label: "ទំព័រដើម" },
  { path: "/catalog", label: "ម៉ឺនុយ" },
  { path: "/history", label: "ប្រវត្តិទូទាត់" },
];

function subscribeToTheme(update: () => void) {
  const root = document.documentElement;
  const observer = new MutationObserver(update);
  observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  try {
    if (localStorage.getItem("gm-coffee-theme") === "dark") root.dataset.theme = "dark";
  } catch { /* The theme can still be toggled when storage is unavailable. */ }
  return () => observer.disconnect();
}

function isDarkTheme() {
  return document.documentElement.dataset.theme === "dark";
}

export function SiteHeader() {
  const path = usePathname();
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const dark = useSyncExternalStore(subscribeToTheme, isDarkTheme, () => false);
  useEffect(() => {
    const update = () => setCount(readCart().items.reduce((sum, item) => sum + item.quantity, 0));
    update();
    window.addEventListener("coffee-cart-change", update);
    return () => window.removeEventListener("coffee-cart-change", update);
  }, []);
  function toggleTheme() {
    const theme = isDarkTheme() ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("gm-coffee-theme", theme); } catch { /* Keep this page's theme. */ }
  }

  return <header className="gm-header sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-sm">
    <nav aria-label="ម៉ឺនុយមេ" className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-2 px-4 py-2.5 sm:gap-x-5 sm:px-6">
      <Link href="/" className="flex min-h-11 items-center gap-2 font-bold text-primary sm:gap-3" onClick={() => setOpen(false)}>
        <Image src="/images/logo.png" alt="" width={44} height={44} className="size-11 shrink-0 object-contain dark:rounded-full dark:bg-[#F7F4EB] dark:p-0.5" />
        <span className="gm-wordmark text-lg tracking-tight" lang="en">GM Coffee</span>
      </Link>
      <div id="customer-nav" className={`${open ? "flex" : "hidden"} order-last w-full flex-wrap gap-1 pt-2 md:order-none md:flex md:w-auto md:rounded-full md:border md:border-border md:bg-card md:p-1`}>
        {links.map(({ path: href, label }) => {
          const active = path === href || path.startsWith(`${href}/`);
          return <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={path === href ? "page" : active ? "location" : undefined}
            className={`flex min-h-11 items-center justify-center rounded-full px-3.5 py-2 text-center text-sm font-medium text-primary transition-colors ${active ? "bg-muted" : "hover:bg-muted/70"}`}>
            {label}
          </Link>;
        })}
      </div>
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" className="size-9 min-h-9 rounded-full p-0 md:hidden"
          aria-label="ម៉ឺនុយ" aria-expanded={open} aria-controls="customer-nav" onClick={() => setOpen(!open)}>
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </Button>
        <Button type="button" variant="ghost" className="size-9 min-h-9 rounded-full p-0"
          aria-label="របៀបងងឹត" aria-pressed={dark} onClick={toggleTheme}>
          {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
        </Button>
        <Button asChild variant={path === "/cart" ? "default" : "outline"} className="min-h-10 rounded-full px-3 py-1.5 tabular-nums">
          <Link href="/cart" aria-label={`កន្ត្រក (${count})`} aria-current={path === "/cart" ? "page" : undefined} onClick={() => setOpen(false)}>
            <ShoppingBag aria-hidden="true" />
            <span className="hidden lg:inline">កន្ត្រក</span>
            <span className="min-w-5 rounded-full bg-gold px-1 text-center text-xs text-[#113027]">{count}</span>
          </Link>
        </Button>
      </div>
    </nav>
  </header>;
}
