import type { CartLine, Product } from "./api";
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

export function addToCart(product: Product, products: Product[], currency: Currency): boolean {
  const saved = readCart();
  const items = saved.currency === currency ? saved.items : [];
  const hasStripe = items.some((item) => products.some((entry) =>
    entry.id === item.product_id && entry.payment_provider === "STRIPE"));

  if ((product.payment_provider === "STRIPE" && items.some((item) => item.product_id !== product.id))
    || (product.payment_provider !== "STRIPE" && hasStripe)) return false;

  const previous = items.find((item) => item.product_id === product.id);
  const quantity = product.payment_provider === "STRIPE" ? 1 : Math.min(20, (previous?.quantity ?? 0) + 1);
  writeCart({ currency, items: [...items.filter((item) => item.product_id !== product.id),
    { product_id: product.id, quantity }] });
  return true;
}
