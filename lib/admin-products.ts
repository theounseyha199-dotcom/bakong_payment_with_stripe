import type { Product } from "./api";
import type { Currency } from "./payment";

export interface AdminProduct extends Product {
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type ProductDraft = {
  name: string;
  description: string;
  USD: string;
  KHR: string;
  is_active: boolean;
};

export function productBody(draft: ProductDraft, currency?: Currency) {
  const fields = { name: draft.name.trim(), description: draft.description.trim(), is_active: draft.is_active };
  if (!fields.name) throw new Error("សូមបញ្ចូលឈ្មោះផលិតផល។");
  const prices = Object.fromEntries((["USD", "KHR"] as const)
    .filter((code) => (!currency || code === currency) && draft[code].trim())
    .map((code) => {
      const price = draft[code].trim();
      const pattern = code === "KHR" ? /^\d{1,12}$/ : /^\d{1,12}(?:\.\d{1,2})?$/;
      if (!pattern.test(price) || !/[1-9]/.test(price)) {
        throw new Error(`${code} · តម្លៃត្រូវធំជាងសូន្យ ហើយមានទម្រង់ត្រឹមត្រូវ។`);
      }
      return [code, price];
    }));
  if (!Object.keys(prices).length) throw new Error("សូមបញ្ចូលតម្លៃយ៉ាងហោចណាស់មួយ។");
  return currency ? { ...fields, price: prices[currency] } : { ...fields, prices };
}

export function localProductImage(url: string | null | undefined) {
  return typeof url === "string" && /^\/uploads\/products\/[a-f0-9]{32}\.webp$/.test(url) ? url : null;
}
