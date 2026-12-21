"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function ScrollReveal({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = scope.current;
    if (!container || !("IntersectionObserver" in window)) return;

    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const observer = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);

        if (motion.matches && !target.contains(document.activeElement)) {
          target.setAttribute("data-scroll-reveal", "entered");
        }
      }
    });

    container.querySelectorAll("[data-scroll-reveal]").forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  return <div ref={scope} className="contents">{children}</div>;
}
