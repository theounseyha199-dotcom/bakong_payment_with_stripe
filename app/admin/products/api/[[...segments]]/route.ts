import { NextRequest, NextResponse } from "next/server";
import { adminCookie, validSession } from "@/lib/admin-session";
import { allowsAdminOrigin } from "@/lib/admin-origin";

const maxBody = 20 * 1024 * 1024 + 65536;
type Context = { params: Promise<{ segments?: string[] }> };

async function productProxy(request: NextRequest, context: Context) {
  const secret = process.env.ADMIN_SESSION_SECRET || "";
  const session = request.cookies.get(adminCookie)?.value || "";
  if (!validSession(session, secret)) return NextResponse.json({ detail: "admin_sign_in_required" }, { status: 401 });
  const token = process.env.BAKONG_ADMIN_TOKEN;
  if (!token) return NextResponse.json({ detail: "admin_configuration_required" }, { status: 503 });
  const path = (await context.params).segments?.join("/") ?? "";
  const isImage = /^[1-9]\d{0,9}\/image$/.test(path);
  const isProduct = /^[1-9]\d{0,9}$/.test(path);
  const method = request.method;
  if (!((!path && ["GET", "POST"].includes(method)) ||
      (isProduct && ["PATCH", "DELETE"].includes(method)) ||
      (isImage && ["POST", "DELETE"].includes(method)))) {
    return NextResponse.json({ detail: "route_not_found" }, { status: 404 });
  }
  if (method !== "GET" && !allowsAdminOrigin(
    request.headers.get("origin"), request.headers.get("host"), process.env.ADMIN_APP_ORIGIN,
  )) {
    return NextResponse.json({ detail: "origin_not_allowed" }, { status: 403 });
  }

  const headers = new Headers({ Authorization: `Bearer ${token}` });
  let body: ArrayBuffer | undefined;
  if (method === "POST" || method === "PATCH") {
    const contentType = request.headers.get("content-type") || "";
    if (!(isImage ? contentType.startsWith("multipart/form-data;") : contentType === "application/json")) {
      return NextResponse.json({ detail: "unsupported_content_type" }, { status: 415 });
    }
    const reader = request.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    const limit = isImage ? maxBody : 8192;
    if (reader) {
      try {
        while (true) {
          const item = await reader.read();
          if (item.done) break;
          size += item.value.length;
          if (size > limit) {
            await reader.cancel();
            return NextResponse.json({ detail: "image_too_large" }, { status: 413 });
          }
          chunks.push(item.value);
        }
      } catch {
        return NextResponse.json({ detail: "upload_disconnected" }, { status: 400 });
      } finally {
        reader.releaseLock();
      }
    }
    const buffer = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.length; }
    body = buffer.buffer;
    headers.set("Content-Type", contentType);
  }

  const base = (process.env.BAKONG_BACKEND_URL || "http://127.0.0.1:8001").replace(/\/+$/, "");
  const query = new URLSearchParams();
  if (method === "GET") {
    for (const key of ["q", "before", "limit"]) {
      const value = request.nextUrl.searchParams.get(key);
      if (value) query.set(key, value);
    }
  }
  try {
    const upstream = await fetch(`${base}/api/v1/admin/products${path ? "/" + path : ""}${query.size ? "?" + query : ""}`, {
      method, headers, body, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20000),
    });
    if (upstream.status === 404) {
      const error = await upstream.clone().json().catch(() => null);
      if (error?.detail !== "product_not_found" && error?.detail !== "product_image_not_found") {
        return NextResponse.json({ detail: "admin_products_route_missing" }, { status: 404 });
      }
    }
    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ detail: "product_service_unavailable" }, { status: 503 });
  }
}

export { productProxy as GET, productProxy as POST, productProxy as PATCH, productProxy as DELETE };
