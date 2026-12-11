import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { PrintReceipt } from "@/components/print-receipt";
import { Card } from "@/components/ui/card";
import { CustomerPaymentDetails } from "@/components/customer-payment-details";
import { fetchCustomerReceipt } from "@/lib/customer-receipt";

export default async function Receipt({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  const payment = await fetchCustomerReceipt(reference);
  if (!payment) notFound();
  return <Card className="mx-auto max-w-2xl rounded-[1.5rem]">
    <p lang="en" className="mb-2 text-sm font-semibold text-primary">GM Coffee</p>
    <h1 className="mb-6 font-semibold">
      {payment.status === "PAID" ? "បង្កាន់ដៃទូទាត់" : "ព័ត៌មានការទូទាត់"}
    </h1>
    {payment.mode === "mock" && <p lang="en">Demonstration receipt · simulated payment only</p>}
    <CustomerPaymentDetails payment={payment} receiverName={payment.receiver_name} />
    {payment.items.length > 0 && <section className="mt-6 border-t border-border pt-4">
      <h2 className="display mb-2">បញ្ជីផលិតផល</h2>
      <ul className="divide-y divide-border">
        {payment.items.map((item, index) => <li key={index} className="flex justify-between gap-4 py-2">
          <span>{item.name}</span><span className="tabular-nums">× {item.quantity}</span>
        </li>)}
      </ul>
    </section>}
    <div className="no-print mt-7 flex flex-wrap gap-3">
      {payment.status === "PAID" && <PrintReceipt />}
      <Button asChild variant="outline"><Link href="/history">ត្រឡប់ទៅប្រវត្តិ</Link></Button>
      <Button asChild><Link href="/catalog">បន្តទិញទំនិញ</Link></Button>
    </div>
  </Card>;
}
