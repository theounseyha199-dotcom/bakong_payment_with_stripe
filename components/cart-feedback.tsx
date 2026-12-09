"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowUpRight, CircleCheck, Info } from "lucide-react";
import { useAnimate } from "motion/react-mini";

export function CartFeedback({ message, success = false }: { message: string; success?: boolean }) {
  const Icon = success ? CircleCheck : Info;
  const [scope, animate] = useAnimate<HTMLDivElement>();
  useEffect(() => {
    if (message && scope.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const animation = animate(scope.current, { opacity: [0.75, 1] }, { duration: 0.2 });
      return () => animation.stop();
    }
  }, [animate, message, scope]);

  return <div ref={scope} role="status" className={message ? undefined : "sr-only"}>
    {message && <div className="flex flex-wrap items-center justify-between gap-x-4 rounded-xl border border-border bg-muted px-4 py-2.5 text-sm">
      <p className="flex min-w-0 items-center gap-2 wrap-anywhere"><Icon aria-hidden="true" className="size-4 shrink-0" />{message}</p>
      <Link href="/cart" className="inline-flex min-h-11 items-center gap-1.5 font-semibold underline-offset-4 hover:underline">
        មើលកន្ត្រក <ArrowUpRight aria-hidden="true" className="size-4" />
      </Link>
    </div>}
  </div>;
}
