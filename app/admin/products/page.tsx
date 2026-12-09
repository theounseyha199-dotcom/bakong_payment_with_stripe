import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminCookie, validSession } from "@/lib/admin-session";
import { ProductManager } from "@/components/product-manager";

export default async function AdminProductsPage() {
  const session = (await cookies()).get(adminCookie)?.value || "";
  if (!validSession(session, process.env.ADMIN_SESSION_SECRET || "")) redirect("/admin");
  return <ProductManager />;
}
