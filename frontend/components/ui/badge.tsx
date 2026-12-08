import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold [&_svg]:size-3.5 [&_svg]:shrink-0", {
  variants: { tone: {
    neutral: "bg-muted text-foreground",
    success: "bg-[#e4f1e8] text-[#174d31]",
    warning: "bg-[#f7edd8] text-[#674712]",
    danger: "bg-[#f8e5de] text-[#782e1e]",
  } },
  defaultVariants: { tone: "neutral" },
});

export function Badge({ className, tone, ...props }: ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
