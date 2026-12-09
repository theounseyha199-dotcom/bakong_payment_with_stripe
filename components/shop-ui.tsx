import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Check, Clock3, CircleAlert, ShoppingBag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { customerStatus } from "@/lib/customer-payment";
import type { PaymentStatus } from "@/lib/payment";

const coffeeImages: Record<string, { file: string; alt: string }> = {
  "Iced Latte": { file: "iced-latte-card", alt: "កាហ្វេឡាតេទឹកកកក្នុងកែវ" },
  "Hot latte": { file: "hot-latte-card", alt: "កាហ្វេឡាតេក្តៅក្នុងពែងកែវ" },
  "Americano": { file: "americano-card", alt: "កាហ្វេខ្មៅក្នុងពែង" },
  "Cappuccino": { file: "cappuccino-card", alt: "កាពូឈីណូក្នុងពែងជាមួយលំនាំពពុះទឹកដោះគោ" },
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
  return <div className="mb-5">
    <h1 className="wrap-anywhere font-bold text-primary">{title}</h1>
    {description && <p className="mt-1 max-w-2xl text-base text-subtle">{description}</p>}
  </div>;
}

export function CheckoutSteps({ step, provider }: { step: number; provider?: "BAKONG" | "STRIPE" }) {
  return <ol aria-label="ជំហានទូទាត់" className="mb-6 grid grid-cols-2 gap-2 rounded-[1.5rem] border border-border bg-card p-2 text-xs sm:grid-cols-4 sm:text-sm">
    {["កន្ត្រក", "ពិនិត្យការបញ្ជាទិញ", provider === "BAKONG" ? "ទូទាត់ KHQR" : provider === "STRIPE" ? "ទូទាត់ Stripe" : "ទូទាត់", "បញ្ជាក់ការទូទាត់"].map((label, index) => (
      <li aria-current={step === index + 1 ? "step" : undefined} key={label}
        className={`flex items-center gap-2 rounded-xl px-2 py-2.5 sm:px-3 ${step === index + 1 ? "bg-primary font-semibold text-white" : "text-subtle"}`}>
        <span aria-hidden="true" className={`grid size-6 shrink-0 place-items-center rounded-full tabular-nums ${step === index + 1 ? "bg-gold text-[#113027]" : "bg-muted text-foreground"}`}>
          {step > index + 1 ? <Check className="size-3.5" /> : index + 1}
        </span><span>{label}</span>
      </li>
    ))}
  </ol>;
}

export function StatusBadge({ status }: { status: PaymentStatus | string }) {
  const tone = status === "PAID" ? "success" : status === "PENDING" ? "warning" : status === "REVIEW_REQUIRED" ? "danger" : "neutral";
  const Icon = status === "PAID" ? Check : status === "PENDING" ? Clock3 : CircleAlert;
  return <Badge tone={tone}><Icon aria-hidden="true" />{customerStatus[status as PaymentStatus] ?? status}</Badge>;
}

export function LoadingRows({ label = "កំពុងផ្ទុក…", grid = false }: { label?: string; grid?: boolean }) {
  return <div role="status">
    <span className="sr-only">{label}</span>
    <div aria-hidden="true" className={`grid gap-3 ${grid ? "sm:grid-cols-2 lg:grid-cols-3" : ""}`}>
      {[0, 1, 2].map((item) => <div key={item} className={`rounded-2xl bg-muted motion-safe:animate-pulse ${grid ? "h-56" : "h-16"}`} />)}
    </div>
  </div>;
}

export function EmptyState({ message, toMenu = false }: { message: string; toMenu?: boolean }) {
  return <div className="grid justify-items-center gap-3 rounded-[1.5rem] border border-dashed border-border bg-card px-4 py-10 text-center sm:py-12">
    <span className="grid size-11 place-items-center rounded-xl bg-muted text-primary"><ShoppingBag aria-hidden="true" className="size-5" /></span>
    <p className="text-subtle">{message}</p>
    {toMenu && <Button asChild variant="outline"><Link href="/catalog"><ArrowLeft aria-hidden="true" /> ទៅម៉ឺនុយ</Link></Button>}
  </div>;
}
