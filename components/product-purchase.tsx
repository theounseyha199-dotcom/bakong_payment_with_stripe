"use client";

import { useRef, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CartFeedback } from "@/components/cart-feedback";
import { api, type Product } from "@/lib/api";
import { addToCart, readCart } from "@/lib/cart";

export function ProductPurchase({ product }: { product: Product }) {
  const [result, setResult] = useState<{ message: string; success?: boolean }>();
  const [busy, setBusy] = useState(false);
  const adding = useRef(false);

  async function add() {
    if (adding.current) return;
    adding.current = true;
    setBusy(true);
    setResult(undefined);
    try {
      const products = await api.products(product.currency);
      const current = products.find((item) => item.id === product.id);
      const saved = readCart();
      if (!current) {
        setResult({ message: "ផលិតផលនេះលែងមានក្នុងម៉ឺនុយ។" });
      } else if (current.available_stock !== undefined &&
        current.available_stock <= (saved.items.find((line) => line.product_id === current.id)?.quantity ?? 0)) {
        setResult({ message: "ស្តុកមិនគ្រប់គ្រាន់។" });
      } else if (saved.items.length && saved.currency !== current.currency) {
        setResult({ message: "កន្ត្រកមានផលិតផលក្នុងរូបិយប័ណ្ណផ្សេង។ សូមពិនិត្យកន្ត្រកជាមុន។" });
      } else if (!addToCart(current, products, current.currency)) {
        setResult({ message: "ផលិតផល Stripe Sandbox ត្រូវទិញក្នុងការបញ្ជាទិញដាច់ដោយឡែក។" });
      } else {
        setResult({ message: `បានបន្ថែម ${current.name} ទៅកន្ត្រក។`, success: true });
      }
    } catch {
      setResult({ message: "មិនអាចបន្ថែមផលិតផលបាន។ សូមព្យាយាមម្ដងទៀត។" });
    } finally {
      adding.current = false;
      setBusy(false);
    }
  }

  return <>
    <Button type="button" variant="gold" disabled={busy || product.available_stock === 0} onClick={() => void add()}>
      <Plus aria-hidden="true" /> {busy ? "កំពុងបន្ថែម…" : product.available_stock === 0 ? "អស់ពីស្តុក" : "បន្ថែមទៅកន្ត្រក"}
    </Button>
    <CartFeedback message={result?.message ?? ""} success={result?.success} />
  </>;
}
