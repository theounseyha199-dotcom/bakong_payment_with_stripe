import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { geistMono, inter, kantumruy } from "./fonts";
import "./globals.css";

export const metadata: Metadata = { title: "GM Coffee · Coffee & Payments", description: "Explore coffee, order in USD or KHR, and try our Bakong Mock and Stripe Sandbox checkout." };

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="km" suppressHydrationWarning className={`${inter.variable} ${kantumruy.variable} ${geistMono.variable}`}><head><script dangerouslySetInnerHTML={{ __html: `try { const t = localStorage.getItem("gm-coffee-theme"); if (t === "light" || t === "dark") document.documentElement.dataset.theme = t; } catch {}` }} /></head><body className="flex min-h-screen flex-col">
    <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-card focus:p-3">រំលងទៅមាតិកា</a>
    <SiteHeader />
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">{children}</main>
    <footer className="border-t border-border bg-card">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-sm sm:px-6">
        <div><strong lang="en">GM Coffee</strong><p className="text-subtle">Bakong KHQR · Stripe Sandbox</p></div>
        <nav aria-label="តំណបាតទំព័រ" className="flex flex-wrap gap-x-5">
          <Link className="inline-flex min-h-11 items-center" href="/catalog">ម៉ឺនុយ</Link>
          <Link className="inline-flex min-h-11 items-center" href="/history">ប្រវត្តិទូទាត់</Link>
        </nav>
        <Link lang="en" href="/admin" className="inline-flex min-h-11 items-center text-subtle underline underline-offset-4">Admin</Link>
      </div>
    </footer>
  </body></html>;
}
