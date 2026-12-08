import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, QrCode } from "lucide-react";

export function SiteFooter() {
  return <footer className="border-t border-border bg-muted">
    <div className="mx-auto grid max-w-6xl items-start gap-6 px-4 py-7 sm:grid-cols-[1fr_auto] sm:px-6 sm:py-9">
      <div>
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-lg font-bold text-primary" lang="en">
          <Image src="/images/logo.png" alt="" width={40} height={40} className="object-contain dark:rounded-full dark:bg-[#F7F4EB] dark:p-0.5" /> GM Coffee
        </Link>
        <p className="mt-1 flex items-center gap-2 text-sm text-subtle"><QrCode aria-hidden="true" className="size-4" /> ទូទាត់តាម Bakong KHQR · USD / KHR</p>
      </div>
      <nav aria-label="តំណភ្ជាប់ខាងក្រោម" className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm font-medium">
        <Link href="/catalog" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">ម៉ឺនុយ</Link>
        <Link href="/history" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">ប្រវត្តិទូទាត់</Link>
        <Link href="/admin" lang="en" className="inline-flex min-h-11 items-center gap-1 text-subtle underline-offset-4 hover:underline">
          Admin <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </Link>
      </nav>
    </div>
  </footer>;
}
