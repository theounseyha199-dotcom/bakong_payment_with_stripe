const localOrigins = new Set(["http://localhost:3000", "http://127.0.0.1:3000"]);

export function allowsAdminOrigin(origin: string | null, host: string | null, configured?: string) {
  if (!origin) return false;
  if (configured?.trim()) {
    // The public origin is set by the operator when a reverse proxy rewrites Host.
    return origin === configured.trim().replace(/\/$/, "");
  }
  // Next.js can construct nextUrl using its bind address instead of the browser host.
  return localOrigins.has(origin) && new URL(origin).host === host?.toLowerCase();
}
