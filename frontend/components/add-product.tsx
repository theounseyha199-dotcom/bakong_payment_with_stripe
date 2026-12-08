"use client";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api, type Product } from "@/lib/api";
import { readCart, writeCart } from "@/lib/cart";
import { addCartProduct } from "@/lib/cart-rules";

export function AddProduct({ product, products, quantities = false }: {
  product: Product; products?: Product[]; quantities?: boolean;
}) {
  const [quantity, setQuantity] = useState(1);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const max = product.payment_provider === "STRIPE" ? 1 : 20;
  async function add(replace = false) {
    setBusy(true);
    setFeedback("");
    try {
      const available = products ?? await api.products(product.currency);
      const result = addCartProduct(readCart(), product, quantity, available, replace);
      if ("error" in result) {
        if (result.error === "currency") setConfirm(true);
        else setFeedback("សូមពិនិត្យចំនួន ឬបំបែកការបញ្ជាទិញ Stripe Sandbox ចេញពីទំនិញផ្សេង។");
        return;
      }
      writeCart(result.cart);
      setConfirm(false);
      setFeedback("បានបន្ថែមទៅកន្ត្រក។");
    } catch { setFeedback("មិនអាចបន្ថែមទំនិញបាន។ សូមសាកល្បងម្តងទៀត។"); }
    finally { setBusy(false); }
  }
  return <div className="space-y-2">
    {quantities && <label className="flex items-center gap-3">ចំនួន
      <select className="field" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))}>
        {Array.from({ length: max }, (_, i) => <option key={i+1}>{i+1}</option>)}
      </select>
    </label>}
    <Button className="w-full" disabled={busy} onClick={() => void add()}>បន្ថែមទៅកន្ត្រក</Button>
    {confirm && <div className="rounded-lg border border-border bg-muted p-3">
      <p>ប្ដូរទៅ {product.currency} នឹងលុបមុខទំនិញក្នុងកន្ត្រកបច្ចុប្បន្ន។</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => void add(true)}>ប្ដូរ និងបន្ថែម</Button>
        <Button variant="outline" disabled={busy} onClick={() => setConfirm(false)}>បោះបង់</Button>
      </div>
    </div>}
    <p role="status" className="text-sm text-subtle">{feedback && <>{feedback} <Link href="/cart" className="underline">មើលកន្ត្រក</Link></>}</p>
  </div>;
}
