import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CheckoutSteps } from "@/components/shop-ui";
import { Card } from "@/components/ui/card";
import { CustomerPaymentDetails } from "@/components/customer-payment-details";
import { fetchCustomerReceipt } from "@/lib/customer-receipt";

export default async function Success({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  const payment = await fetchCustomerReceipt(reference);
  if (!payment) redirect("/history");
  if (payment.status !== "PAID") redirect(`/receipt/${encodeURIComponent(reference)}`);

  return <><CheckoutSteps step={4} provider="BAKONG" /><Card className="mx-auto max-w-2xl rounded-[1.5rem]">
    <span className="mb-3 grid size-11 place-items-center rounded-full bg-[#e4f1e8] text-[#174d31]"><CircleCheck aria-hidden="true" className="size-6" /></span>
    <h1 className="mb-6 font-semibold">ការទូទាត់បានជោគជ័យ</h1>
    <p lang="en" className="mb-4 text-sm text-subtle">Payment successful. Thank you for your purchase.</p>
    <CustomerPaymentDetails payment={payment} receiverName={payment.receiver_name} />
    <div className="mt-7 flex flex-wrap gap-3">
      <Button asChild><Link href={`/receipt/${encodeURIComponent(reference)}`}>មើលបង្កាន់ដៃ</Link></Button>
      <Button asChild variant="outline"><Link href="/catalog">បន្តទិញទំនិញ</Link></Button>
    </div>
  </Card></>;
}
