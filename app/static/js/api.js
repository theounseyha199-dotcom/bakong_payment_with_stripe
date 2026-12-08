export const get = (id) => document.getElementById(id);

export async function api(path, options = {}) {
  const response = await fetch(path, {cache: "no-store", ...options});
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const error = new Error(typeof body.detail === "string" ? body.detail : `HTTP ${response.status}`);
    error.retryAfter = Number(response.headers.get("Retry-After")) || 0;
    throw error;
  }
  return response.json();
}

export async function configuration() {
  const config = await api("/health/bakong");
  get("mode").textContent = config.mode === "mock" ? "MOCK PAYMENT" : "";
  return config;
}

export function money(amount, currency) {
  const [whole, fraction = ""] = String(amount).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return currency === "USD" ? `$${grouped}.${fraction.padEnd(2, "0")}` : `៛${grouped}`;
}
