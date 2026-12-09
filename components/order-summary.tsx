import type { ReactNode } from "react";
import { CreditCard, QrCode } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export function OrderSummary({ amount, currency, stripe = false, mock = false, children }: {
  amount: string;
  currency: string;
  stripe?: boolean;
  mock?: boolean;
  children: ReactNode;
}) {
  const Icon = stripe ? CreditCard : QrCode;
  return <Card className="min-w-0 rounded-[1.5rem] bg-cafe-ivory p-5 sm:p-6">
    <h2 className="font-bold text-primary">សង្ខេបការបញ្ជាទិញ</h2>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <Badge tone={stripe || mock ? "warning" : "neutral"} lang="en">
        <Icon aria-hidden="true" /> {stripe ? "Stripe Sandbox · TEST MODE" : mock ? "Bakong KHQR · MOCK PAYMENT" : "Bakong KHQR"}
      </Badge>
    </div>
    <dl className="my-5 grid gap-2 border-y border-border py-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4"><dt className="text-sm text-subtle">រូបិយប័ណ្ណ</dt><dd className="font-medium" lang="en">{currency}</dd></div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4"><dt className="font-semibold">សរុប</dt>
        <dd className="amount wrap-anywhere text-2xl text-primary" lang="en">{amount}</dd></div>
    </dl>
    <div className="grid gap-2">{children}</div>
  </Card>;
}
