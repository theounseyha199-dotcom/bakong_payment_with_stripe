"use client";
import { useRef, useState } from "react";
import { manageRefund } from "@/app/admin/stripe/actions";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/notice";

interface Refund {
  id: string; provider_id: string | null; amount_minor: number; status: string; currency: string;
}
interface RefundHistory { remaining_minor: number; refunded_minor: number; refunds: Refund[] }
const usd = (minor: number) => `$${Math.floor(minor / 100)}.${String(minor % 100).padStart(2, "0")}`;

export function StripeRefund({ id }: { id: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [history, setHistory] = useState<RefundHistory>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const retry = useRef<{ amount?: number; reason: string; key: string }>(null);
  const lock = useRef(false);

  async function run(submit: boolean) {
    if (lock.current) return;
    let minor: number | undefined;
    if (submit) {
      if (!confirmed || !history) return;
      if (amount.trim()) {
        if (!/^\d{1,5}(\.\d{1,2})?$/.test(amount)) { setError("បញ្ចូលចំនួន USD ដែលមានទសភាគដល់ពីរខ្ទង់។"); return; }
        const [whole, cents = ""] = amount.split(".");
        minor = Number(whole) * 100 + Number(cents.padEnd(2, "0"));
        if (minor < 1 || minor > history.remaining_minor) { setError("ចំនួនត្រូវតែស្ថិតក្នុងទឹកប្រាក់ដែលនៅសល់។"); return; }
      }
      if (!retry.current || retry.current.amount !== minor || retry.current.reason !== reason)
        retry.current = { amount: minor, reason, key: crypto.randomUUID() };
    }
    lock.current = true;
    setBusy(true); setError("");
    try {
      const result = await manageRefund(id, minor, submit ? retry.current?.key : undefined, reason);
      if (result.error) setError(result.error === "refund_exceeds_remaining" ? "ចំនួនលើសទឹកប្រាក់ដែលអាចសងវិញ។" :
        "មិនអាចទទួលលទ្ធផលបាន។ បើបានផ្ញើសំណើ សូមសាកល្បងចំនួនដដែលម្ដងទៀត។");
      else { setHistory(result.data); if (submit) { setAmount(""); setConfirmed(false); retry.current = null; } }
    } catch { setError("មិនអាចទាក់ទង Backend បាន។"); }
    finally { lock.current = false; setBusy(false); }
  }

  return <>
    <Button variant="outline" onClick={() => { dialog.current?.showModal(); void run(false); }}>Sandbox Refunds</Button>
    <dialog ref={dialog} className="m-auto max-h-[85vh] w-[min(94vw,34rem)] overflow-auto rounded-xl border border-border bg-card text-foreground p-5 backdrop:bg-black/50" aria-labelledby={`refund-${id}`}>
      <h2 id={`refund-${id}`} className="display">Stripe Sandbox Refund</h2>
      <p className="my-3">ការសងប្រាក់សាកល្បង។</p>
      {error && <Notice>{error}</Notice>}
      {busy && <p role="status">កំពុងដំណើរការ…</p>}
      {history && <>
        <p>អាចសងវិញ {usd(history.remaining_minor)} · សងរួច {usd(history.refunded_minor)}</p>
        <ul className="my-3 divide-y divide-border">{history.refunds.map((row) => <li key={row.id} className="py-2 wrap-anywhere">{usd(row.amount_minor)} · {row.status} {row.provider_id}</li>)}</ul>
        {!!history.remaining_minor && <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); void run(true); }}>
          <label className="grid gap-1">ចំនួន USD (ទុកទទេសម្រាប់សងទាំងអស់)
            <input className="field" value={amount} inputMode="decimal" onChange={(event) => setAmount(event.target.value)} disabled={busy} />
          </label>
          <label className="grid gap-1">មូលហេតុ
            <select className="field" value={reason} onChange={(event) => setReason(event.target.value)} disabled={busy}>
              <option value="">ជ្រើសរើសមូលហេតុ</option><option value="requested_by_customer">Customer request</option>
              <option value="duplicate">Duplicate</option><option value="fraudulent">Fraudulent</option>
            </select>
          </label>
          <label><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> បញ្ជាក់ចំនួនដែលត្រូវសង</label>
          <Button type="submit" disabled={!confirmed || busy}>ផ្ញើ Sandbox Refund</Button>
        </form>}
      </>}
      <Button className="mt-4" variant="outline" onClick={() => dialog.current?.close()}>បិទ</Button>
    </dialog>
  </>;
}
