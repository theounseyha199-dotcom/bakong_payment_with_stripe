import Link from "next/link";
import { ArrowUpRight, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CoffeePhoto } from "@/components/shop-ui";
import { FeaturedDrinks } from "@/components/featured-drinks";
import { Badge } from "@/components/ui/badge";
import { ScrollReveal } from "@/components/scroll-reveal";

export default function Home() {
  return <>
    <section className="grid overflow-hidden rounded-[2rem] bg-primary text-primary-foreground shadow-sm md:grid-cols-[.9fr_1.1fr]">
      <div className="flex flex-col items-start justify-center gap-5 px-6 py-8 sm:px-10 md:py-10 lg:px-14">
        <span className="text-sm font-semibold tracking-[0.18em] text-gold" lang="en">GM COFFEE</span>
        <h1 className="max-w-sm font-heading text-[clamp(2.1rem,5vw,3.75rem)] font-bold leading-[1.4]">កាហ្វេដែលអ្នកចូលចិត្ត</h1>
        <p className="max-w-xs text-base text-[#F7F4EB]">ជ្រើសរើសពីម៉ឺនុយ ហើយទូទាត់តាម Bakong KHQR ជា USD ឬ KHR។</p>
        <Button asChild variant="gold" className="gap-4 px-6 py-3">
          <Link href="/catalog">មើលម៉ឺនុយ <ArrowUpRight aria-hidden="true" /></Link>
        </Button>
      </div>
      <div className="relative">
        <CoffeePhoto priority className="aspect-[16/9] md:aspect-auto md:h-full" sizes="(min-width: 1152px) 610px, (min-width: 768px) 55vw, 100vw" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-linear-to-b from-primary to-transparent md:inset-y-0 md:right-auto md:h-auto md:w-[28%] md:bg-linear-to-r md:from-[#153B30] md:via-[#153B30]/20 md:to-transparent" />
      </div>
    </section>
    <ScrollReveal>
      <FeaturedDrinks />
      <section data-scroll-reveal aria-labelledby="khqr-payment" className="rounded-[1.5rem] border border-border bg-cafe-ivory px-6 py-6 sm:flex sm:items-center sm:justify-between sm:gap-8 sm:px-8">
        <div className="flex items-start gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground"><QrCode aria-hidden="true" className="size-5" /></span>
          <div>
            <h2 id="khqr-payment" className="display">ទូទាត់តាម Bakong KHQR</h2>
            <p className="mt-1 max-w-xl text-subtle">ស្កេន QR ជាមួយកម្មវិធីធនាគារដែលគាំទ្រ។ ពិនិត្យឈ្មោះអ្នកទទួល និងចំនួនទឹកប្រាក់ មុនបញ្ជាក់ក្នុងកម្មវិធី។</p>
          </div>
        </div>
        <Badge className="mt-3 shrink-0 bg-card sm:mt-0" lang="en">USD / KHR</Badge>
      </section>
    </ScrollReveal>
  </>;
}
