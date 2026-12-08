import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CoffeePhoto } from "@/components/shop-ui";

export default function Home() {
  return <>
    <section className="grid overflow-hidden rounded-2xl bg-primary text-primary-foreground md:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col items-start justify-center p-6 sm:p-10 lg:p-12">
        <p lang="en" className="mb-3 text-xs font-semibold uppercase tracking-[.18em] text-[#e1bd98]">GM Coffee</p>
        <h1 className="display max-w-lg">កាហ្វេដែលអ្នកចូលចិត្ត</h1>
        <p className="my-5 max-w-sm text-base text-[#f0e7dc]">ជ្រើសរើសពីម៉ឺនុយ ហើយទូទាត់តាម Bakong KHQR ជា USD ឬ KHR។</p>
        <Button asChild className="bg-white text-primary hover:bg-muted"><Link href="/catalog">មើលម៉ឺនុយ</Link></Button>
      </div>
      <CoffeePhoto priority className="min-h-64 md:min-h-96" sizes="(min-width: 768px) 50vw, 100vw" />
    </section>
    <section className="my-8 border-b border-border pb-7">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="display">ជម្រើសកាហ្វេ</h2>
        <Link href="/catalog" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-4">មើលតម្លៃក្នុងម៉ឺនុយ</Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {["Iced Latte", "Americano", "Cappuccino"].map((name) => (
          <Link key={name} href="/catalog" className="group overflow-hidden rounded-xl border border-border bg-card">
            <CoffeePhoto className="aspect-[2/1]" product={name} />
            <p className="px-4 py-3 font-semibold text-primary group-hover:underline" lang="en">{name}</p>
          </Link>
        ))}
      </div>
    </section>
    <section aria-label="Bakong KHQR" className="max-w-xl">
      <h2 className="display">ទូទាត់តាម Bakong KHQR</h2>
      <p className="mt-2 text-base text-subtle">ស្កេន QR ជាមួយកម្មវិធីធនាគារដែលគាំទ្រ។ ពិនិត្យឈ្មោះអ្នកទទួល និងចំនួនទឹកប្រាក់ មុនបញ្ជាក់ក្នុងកម្មវិធី។</p>
    </section>
  </>;
}
