import { StripeCheckout } from "@/components/stripe-checkout";

export const metadata = { referrer: "no-referrer" } as const;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <StripeCheckout id={(await params).id} />;
}
