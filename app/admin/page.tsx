import { cookies } from "next/headers";
import { adminCookie, validSession } from "@/lib/admin-session";
import { money } from "@/lib/payment";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/notice";
import Link from "next/link";
import { AdminTransactions, type AdminTransaction } from "@/components/admin-transactions";
import { EmptyState, PageHeading } from "@/components/shop-ui";
import { login, logout } from "./actions";

interface Summary {
  total_orders: number; successful_payments: number; pending_payments: number; review_required: number;
  usd_revenue: string; khr_revenue: string; mock_usd_volume: string; mock_khr_volume: string;
}
async function privileged<T>(path: string): Promise<T> {
  const backend = process.env.BAKONG_BACKEND_URL || "http://127.0.0.1:8001";
  const response = await fetch(`${backend}/api/v1/transactions${path}`, {
    headers: { Authorization: `Bearer ${process.env.BAKONG_ADMIN_TOKEN || ""}` },
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Admin API unavailable");
  return response.json();
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ error?: string; before?: string }> }) {
  const session = (await cookies()).get(adminCookie)?.value || "";
  const secret = process.env.ADMIN_SESSION_SECRET || "";
  if (!validSession(session, secret)) {
    const { error } = await searchParams;
    return <Card className="mx-auto max-w-md">
      <h1 className="display mb-6" lang="en">Admin</h1>
      {error && <Notice>{error === "setup" ? "Admin configuration មិនទាន់គ្រប់គ្រាន់។" : "ពាក្យសម្ងាត់មិនត្រឹមត្រូវ។"}</Notice>}
      <form action={login} className="grid gap-4">
        <label htmlFor="admin-password">ពាក្យសម្ងាត់ Admin</label>
        <input id="admin-password" className="rounded-xl border border-border p-3" type="password" name="password" required autoComplete="current-password" />
        <Button type="submit">ចូល Dashboard</Button>
      </form>
    </Card>;
  }

  const { before } = await searchParams;
  const cursor = before && /^[1-9][0-9]{0,14}$/.test(before) ? before : null;
  const result = await Promise.all([
    privileged<Summary>("/summary"),
    privileged<AdminTransaction[]>(`?limit=30${cursor ? `&before=${cursor}` : ""}`),
  ]).catch(() => null);
  return <>
    <div className="mb-8 flex flex-wrap items-center justify-between gap-4"><PageHeading title="Admin Dashboard" description="ស្ថិតិការបញ្ជាទិញ និងប្រវត្តិ Transaction" />
      <div className="flex flex-wrap gap-2"><Button asChild><Link href="/admin/products">គ្រប់គ្រងផលិតផល</Link></Button>
      <Button asChild variant="outline"><Link href="/admin/stripe">Stripe Sandbox</Link></Button>
      <form action={logout}><Button type="submit" variant="outline">ចាកចេញ</Button></form></div></div>
    {!result ? <Notice>មិនអាចផ្ទុក Admin API។ សូមពិនិត្យ Backend និង Admin configuration។</Notice> : <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          ["ការបញ្ជាទិញសរុប", result[0].total_orders],
          ["ការទូទាត់ជោគជ័យ", result[0].successful_payments],
          ["កំពុងរង់ចាំ", result[0].pending_payments],
          ["ត្រូវការពិនិត្យ", result[0].review_required],
          ["ចំណូលពិត USD", money(result[0].usd_revenue, "USD")],
          ["ចំណូលពិត KHR", money(result[0].khr_revenue, "KHR")],
          ["Bakong Mock USD", money(result[0].mock_usd_volume, "USD")],
          ["Bakong Mock KHR", money(result[0].mock_khr_volume, "KHR")],
        ].map(([label, value]) => <Card key={label}><p className="text-sm">{label}</p><strong className="amount mt-2 block text-3xl">{value}</strong></Card>)}
      </div>
      <Card className="mt-7"><h2 className="display mb-5">ប្រវត្តិ Transaction</h2>
        {result[1].length === 0 ? <EmptyState message="មិនទាន់មាន transaction ក្នុងទំព័រនេះ។" /> : <AdminTransactions rows={result[1]} />}
        <div className="mt-5 flex flex-wrap gap-2">
          {cursor && <Button asChild variant="outline"><Link href="/admin">ទំព័រដំបូង</Link></Button>}
          {result[1].length === 30 && <Button asChild variant="outline"><Link href={`/admin?before=${result[1][29].id}`}>ទំព័របន្ទាប់</Link></Button>}
        </div>
      </Card>
    </>}
  </>;
}
