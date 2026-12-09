"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminCookie, adminLifetime, safeEqual, signSession } from "@/lib/admin-session";

export async function login(data: FormData) {
  const password = process.env.ADMIN_DASHBOARD_PASSWORD || "";
  const secret = process.env.ADMIN_SESSION_SECRET || "";
  const submitted = data.get("password");
  if (!password || secret.length < 32 || !process.env.BAKONG_ADMIN_TOKEN) redirect("/admin?error=setup");
  if (typeof submitted !== "string" || !safeEqual(submitted, password)) redirect("/admin?error=login");
  (await cookies()).set(adminCookie, signSession(Math.floor(Date.now() / 1000) + adminLifetime, secret), {
    httpOnly: true, sameSite: "strict", secure: process.env.ADMIN_SECURE_COOKIE === "true",
    maxAge: adminLifetime, path: "/admin",
  });
  redirect("/admin");
}

export async function logout() {
  (await cookies()).set(adminCookie, "", { path: "/admin", maxAge: 0, httpOnly: true, sameSite: "strict",
    secure: process.env.ADMIN_SECURE_COOKIE === "true" });
  redirect("/admin");
}
