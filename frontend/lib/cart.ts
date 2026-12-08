import type { CartLine } from "./api";
import type { Currency } from "./payment";
export interface Cart { currency: Currency; items: CartLine[] }
const key = "bakong-coffee-cart";

export function readCart(): Cart {
  try {
    const raw = JSON.parse(sessionStorage.getItem(key) || "null");
    if (raw && ["USD", "KHR"].includes(raw.currency) && Array.isArray(raw.items)) {
      return { currency: raw.currency, items: raw.items.filter((item: CartLine) => item &&
        Number.isInteger(item.product_id) && item.product_id > 0 &&
        Number.isInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 20) };
    }
  } catch { /* Unavailable storage leaves an empty cart. */ }
  return { currency: "USD", items: [] };
}

export function writeCart(cart: Cart) {
  sessionStorage.setItem(key, JSON.stringify(cart));
  window.dispatchEvent(new Event("coffee-cart-change"));
}
