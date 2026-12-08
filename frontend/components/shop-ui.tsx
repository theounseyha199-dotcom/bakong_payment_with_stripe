import Image from "next/image";
import Link from "next/link";
import { customerStatus } from "@/lib/customer-payment";
import type { PaymentStatus } from "@/lib/payment";

const coffeeImages: Record<string, { file: string; alt: string }> = {
  "Iced Latte": { file: "iced-latte", alt: "កាហ្វេឡាតេទឹកកកក្នុងកែវ" },
  "Americano": { file: "americano", alt: "កាហ្វេខ្មៅក្នុងពែង" },
  "Cappuccino": { file: "cappuccino", alt: "កាពូឈីណូក្នុងពែងជាមួយលំនាំពពុះទឹកដោះគោ" },
};

export function CoffeePhoto({ className = "", product, priority = false, sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" }: {
  className?: string; product?: string; priority?: boolean; sizes?: string;
}) {
  const photo = (product && coffeeImages[product]) || {
    file: "coffee-counter", alt: "កាហ្វេក្តៅ និងកាហ្វេទឹកកកលើតុហាង",
  };
  return <div className={`relative overflow-hidden bg-muted ${className}`}>
    <Image src={`/coffee/${photo.file}.webp`} alt={photo.alt} fill preload={priority}
      sizes={sizes} className="object-cover" />
  </div>;
}

export function PageHeading({ title, description }: { title: string; description?: string }) {
  return <div className="mb-6">
    <h1 className="display">{title}</h1>
    {description && <p className="mt-2 text-base text-subtle">{description}</p>}
  </div>;
}

export function CheckoutSteps({ step }: { step: number }) {
  return <ol aria-label="ជំហានទូទាត់" className="mb-6 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
    {["កន្ត្រក", "ពិនិត្យការបញ្ជាទិញ", "ទូទាត់ KHQR", "បញ្ជាក់ការទូទាត់"].map((label, index) => (
      <li aria-current={step === index + 1 ? "step" : undefined} key={label}
        className={`rounded-lg border border-border px-2 py-2 sm:px-3 ${step === index + 1 ? "border-primary bg-primary text-white" : "bg-card text-subtle"}`}>
        <span className="mr-1 tabular-nums">{index + 1}.</span>{label}
      </li>
    ))}
  </ol>;
}

const tones: Record<PaymentStatus, string> = {
  PAID: "bg-[#e4f1e8] text-[#174d31]",
  PENDING: "bg-[#f7edd8] text-[#674712]",
  REVIEW_REQUIRED: "bg-[#f8e5de] text-[#782e1e]",
  EXPIRED: "bg-muted text-foreground",
  CANCELED: "bg-muted text-foreground",
};

export function StatusBadge({ status }: { status: PaymentStatus }) {
  return <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ${tones[status]}`}>
    <span aria-hidden="true">{status === "PAID" ? "✓" : status === "PENDING" ? "◷" : "•"}</span>
    {customerStatus[status]}
  </span>;
}

export function LoadingRows({ label = "កំពុងផ្ទុក…", grid = false }: { label?: string; grid?: boolean }) {
  return <div role="status">
    <span className="sr-only">{label}</span>
    <div aria-hidden="true" className={`grid gap-3 ${grid ? "sm:grid-cols-2 lg:grid-cols-3" : ""}`}>
      {[0, 1, 2].map((item) => <div key={item} className={`rounded-xl bg-muted ${grid ? "h-56" : "h-16"}`} />)}
    </div>
  </div>;
}

export function EmptyState({ message, toMenu = false }: { message: string; toMenu?: boolean }) {
  return <div className="rounded-xl border border-border bg-card p-6">
    <p>{message}</p>
    {toMenu && <Link href="/catalog" className="mt-2 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">ទៅម៉ឺនុយ</Link>}
  </div>;
}
