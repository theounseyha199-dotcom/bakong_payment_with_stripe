import localFont from "next/font/local";

export const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
  adjustFontFallback: false,
});

export const kantumruy = localFont({
  src: "./fonts/kantumruy-pro-khmer.woff2",
  variable: "--font-kantumruy",
  weight: "100 700",
  display: "swap",
  adjustFontFallback: false,
});

export const notoSansKhmer = localFont({
  src: "./fonts/noto-sans-khmer.woff2",
  variable: "--font-noto-khmer",
  weight: "400 500",
  display: "swap",
  adjustFontFallback: false,
});

export const geistMono = localFont({
  src: "./fonts/geist-mono-latin.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  display: "swap",
  adjustFontFallback: false,
  preload: false,
});
