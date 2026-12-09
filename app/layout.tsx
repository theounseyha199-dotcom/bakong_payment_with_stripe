import type { Metadata } from "next";
import { themeBoot } from "@/lib/theme-boot";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { geistMono, inter, kantumruy, notoSansKhmer } from "./fonts";
import "./globals.css";

const title = "GM Coffee | Coffee Menu & Bakong KHQR";
const description = "Browse GM Coffee’s menu and order your favorite drinks in USD or KHR with Bakong KHQR.";
const icon = { url: "/images/site-icon.png", sizes: "180x180", type: "image/png" };
const socialImage = {
  url: "/images/gm-coffee-social.jpg",
  width: 1200,
  height: 630,
  alt: "GM Coffee logo beside a cappuccino and iced latte",
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_ORIGIN || "http://localhost:3000"),
  title,
  description,
  icons: { icon, apple: icon },
  openGraph: { type: "website", siteName: "GM Coffee", locale: "km_KH", title, description, images: [socialImage] },
  twitter: { card: "summary_large_image", title, description, images: [socialImage] },
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html suppressHydrationWarning lang="km" className={`${inter.variable} ${kantumruy.variable} ${notoSansKhmer.variable} ${geistMono.variable}`}><head><script dangerouslySetInnerHTML={{ __html: themeBoot }} /></head><body className="flex min-h-screen flex-col">
    <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-card focus:p-3">រំលងទៅមាតិកា</a>
    <SiteHeader />
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    <SiteFooter />
  </body></html>;
}
