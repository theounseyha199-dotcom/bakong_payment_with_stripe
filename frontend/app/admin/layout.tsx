import Link from "next/link";
import { cookies } from "next/headers";
import { adminCookie, validSession } from "@/lib/admin-session";
import { Button } from "@/components/ui/button";
import { logout } from "./actions";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = (await cookies()).get(adminCookie)?.value ?? "";
  if (!validSession(session, process.env.ADMIN_SESSION_SECRET ?? "")) return children;
  return <div className="grid gap-6 md:grid-cols-[11rem_minmax(0,1fr)]">
    <aside className="hidden self-start rounded-xl border border-border bg-card p-3 md:sticky md:top-24 md:block">
      <p className="px-3 pb-3 text-sm font-semibold text-subtle" lang="en">GM Coffee Admin</p>
      <nav className="grid gap-1" aria-label="Admin workspace">
        <Link className="flex min-h-11 items-center rounded-md px-3 hover:bg-muted" href="/admin">ទិដ្ឋភាពទូទៅ</Link>
        <Link className="flex min-h-11 items-center rounded-md px-3 hover:bg-muted" href="/admin/products">ទំនិញ</Link>
        <Link className="flex min-h-11 items-center rounded-md px-3 hover:bg-muted" href="/admin/stripe">Stripe Sandbox</Link>
      </nav>
      <form action={logout} className="mt-4 border-t border-border px-2 pt-3"><Button variant="outline" type="submit">ចាកចេញ</Button></form>
    </aside>
    <div className="min-w-0">{children}</div>
  </div>;
}
