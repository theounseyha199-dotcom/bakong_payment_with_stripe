import Link from "next/link";
import { ArrowUpRight, QrCode } from "lucide-react";
import Image from "next/image";
import { CoffeeSticker } from "@/components/coffee-sticker";
import { FeaturedDrinks } from "@/components/featured-drinks";
import { Badge } from "@/components/ui/badge";
import { ScrollReveal } from "@/components/scroll-reveal";

export default function Home() {
  return <>
    <section className="gm-poster">
      <div className="gm-copy">
        <h1 lang="en" translate="no"><span className="block">GOOD<CoffeeSticker /></span>MORNING!</h1>
        <p>ចាប់ផ្ដើមថ្ងៃថ្មីជាមួយកាហ្វេដែលអ្នកចូលចិត្ត។</p>
        <Link href="/catalog" className="gm-order">មើលម៉ឺនុយ <ArrowUpRight aria-hidden="true" /></Link>
      </div>
      <div className="gm-shot">
        <Image src="/coffee/gm-duo.webp" alt="កាហ្វេឡាតេទឹកកក និងម៉ាចាឡាតេ GM Coffee" fill preload
          sizes="(min-width:1152px) 595px, (min-width:768px) 54vw, 100vw" className="object-cover" />
      </div>
    </section>
    <div className="gm-strip" aria-hidden="true">
      {[0, 1].map(i => <div key={i} lang="en">
        {["GM COFFEE", "កាហ្វេ", "GOOD MORNING", "USD / KHR", "BAKONG KHQR"].map(item =>
          <span key={item}><b>✳</b>{item}</span>)}
      </div>)}
    </div>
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
