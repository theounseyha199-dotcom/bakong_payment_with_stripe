import type { Cart } from "./cart";
import type { Product } from "./api";

export function addCartProduct(cart: Cart, product: Product, quantity: number, products: Product[], replace: boolean): { cart: Cart } | { error: "currency" | "provider" | "quantity" } {
  const switching = cart.currency !== product.currency && cart.items.length > 0;
  if (switching && !replace) return { error: "currency" } as const;
  const items = switching ? [] : cart.items;
  const existing = items.find((item) => item.product_id === product.id);
  if ((product.payment_provider === "STRIPE" && items.some((item) => item.product_id !== product.id))
     || (product.payment_provider !== "STRIPE" && items.some((item) =>
       !products.some((known) => known.id === item.product_id && known.payment_provider !== "STRIPE")))) {
    return { error: "provider" } as const;
  }
  const max = product.payment_provider === "STRIPE" ? 1 : 20;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > max) return { error: "quantity" } as const;
  return { cart: { currency: product.currency, items: [
    ...items.filter((item) => item.product_id !== product.id),
    { product_id: product.id, quantity: Math.min(max, (existing?.quantity ?? 0) + quantity) },
  ] } } as const;
}
