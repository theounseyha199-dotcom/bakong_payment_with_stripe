import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl text-center px-5 py-2.5 text-sm font-semibold leading-[1.75] transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  { variants: { variant: {
    default: "bg-primary text-primary-foreground hover:bg-[#285646]",
    outline: "border border-border bg-transparent text-foreground hover:bg-muted",
    gold: "bg-gold text-[#113027] hover:bg-[#e5b46e] focus-visible:outline-gold",
    ghost: "text-foreground hover:bg-muted",
  } }, defaultVariants: { variant: "default" } },
);

export function Button({ className, variant, asChild = false, ...props }:
  ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant }), className)} {...props} />;
}
