import { PaymentPanel } from "@/components/payment-panel";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <PaymentPanel id={(await params).id} />;
}
