"use client";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shop-ui";

export interface AdminTransaction {
  id: number;
  payment_id: string;
  order_id: string;
  payment_reference: string;
  transaction_hash: string | null;
  currency: string;
  amount: string;
  payment_status: string;
  validation_status: string;
  transaction_timestamp: string | null;
  created_at: string;
  payment_created_at: string;
  paid_at: string | null;
  mode: "mock" | "real";
}

export function AdminTransactions({ rows }: { rows: AdminTransaction[] }) {
  const [search, setSearch] = useState("");
  const [currency, setCurrency] = useState("");
  const [mode, setMode] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<AdminTransaction>();
  const [copyMessage, setCopyMessage] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const needle = search.trim().toLowerCase();
  const visible = rows.filter((row) => (!currency || row.currency === currency) && (!mode || row.mode === mode) &&
    (!status || row.payment_status === status) &&
    [row.payment_id, row.order_id, row.payment_reference, row.transaction_hash].some((value) => value?.toLowerCase().includes(needle)));

  async function copyHash(hash: string) {
    try {
      await navigator.clipboard.writeText(hash);
      setCopyMessage("បានចម្លង Transaction Hash។");
    } catch {
      setCopyMessage("មិនអាចចម្លងដោយស្វ័យប្រវត្តិ។ សូមជ្រើស hash ហើយចម្លងដោយដៃ។");
    }
  }

  return <>
    <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
      <label className="grid min-w-0 gap-1 text-sm">ស្វែងរកក្នុងទំព័រនេះ<input type="search" className="field min-w-0" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Payment ID, Order ID, Reference, Hash" /></label>
      <label className="grid gap-1 text-sm">Currency<select className="field" value={currency} onChange={(event) => setCurrency(event.target.value)}>
        <option value="">ទាំងអស់</option><option>USD</option><option>KHR</option>
      </select></label>
      <label className="grid gap-1 text-sm">Mode<select className="field" value={mode} onChange={(event) => setMode(event.target.value)}>
        <option value="">ទាំងអស់</option><option>real</option><option>mock</option>
      </select></label>
      <label className="grid gap-1 text-sm">Status<select className="field" value={status} onChange={(event) => setStatus(event.target.value)}>
        <option value="">ទាំងអស់</option><option>PAID</option><option>REVIEW_REQUIRED</option>
      </select></label>
    </div>
    {visible.length === 0 ? <EmptyState message="គ្មាន transaction ត្រូវនឹងការស្វែងរក។" /> : (
      <div className="overflow-x-auto" role="region" aria-label="តារាង Transaction" tabIndex={0}>
        <table className="w-full min-w-[44rem] text-left text-sm">
          <thead className="bg-muted"><tr>{["Reference / Payment ID", "Hash", "Amount", "Status", "Details"].map((label) =>
            <th scope="col" className="p-3" key={label}>{label}</th>)}</tr></thead>
          <tbody>{visible.map((row) => <tr className="border-b border-border align-top" key={row.id}>
            <td className="max-w-48 p-3"><p className="wrap-anywhere font-semibold">{row.payment_reference}</p><p className="wrap-anywhere font-mono text-sm text-subtle">{row.payment_id}</p></td>
            <td className="p-3 font-mono text-sm">{row.transaction_hash ? <span title={row.transaction_hash}>{row.transaction_hash.slice(0, 12)}…</span> : "—"}</td>
            <td className="amount whitespace-nowrap p-3">{row.amount} {row.currency}<br /><span className="text-sm">{row.mode}</span></td>
            <td className="p-3"><p className="font-semibold">{row.payment_status}</p><p className="text-sm text-subtle">{row.validation_status}</p></td>
            <td className="p-3"><Button variant="outline" onClick={(event) => {
              opener.current = event.currentTarget;
              setSelected(row);
              setCopyMessage("");
              dialog.current?.showModal();
            }}>មើលលម្អិត</Button></td>
          </tr>)}</tbody>
        </table>
      </div>
    )}
    <dialog ref={dialog} aria-labelledby="transaction-detail-title"
      onClose={() => opener.current?.focus()}
      className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-xl overflow-auto rounded-2xl border border-border bg-card p-5 text-foreground backdrop:bg-black/45">
      <h2 id="transaction-detail-title" className="display mb-4">ព័ត៌មាន Transaction</h2>
      {selected && <dl className="grid gap-3 text-sm">
        {[
          ["Payment ID", selected.payment_id], ["Order ID", selected.order_id], ["Payment Reference", selected.payment_reference],
          ["Transaction Hash", selected.transaction_hash], ["Amount", `${selected.amount} ${selected.currency}`],
          ["Mode", selected.mode], ["Payment Status", selected.payment_status],
          ["Validation", selected.validation_status], ["Payment created", selected.payment_created_at],
          ["Record created", selected.created_at], ["Payment confirmed", selected.paid_at],
          ["Provider timestamp", selected.transaction_timestamp],
        ].map(([label, value]) => <div className="border-b border-border pb-2" key={label}>
          <dt className="font-semibold">{label}</dt><dd className="wrap-anywhere">{value ?? "—"}</dd>
        </div>)}
      </dl>}
      <div className="mt-4 flex flex-wrap gap-2">
        {selected?.transaction_hash && <Button variant="outline" onClick={() => {
          if (selected.transaction_hash) void copyHash(selected.transaction_hash);
        }}>ចម្លង Hash</Button>}
        <form method="dialog"><Button type="submit" autoFocus>បិទ</Button></form>
      </div>
      <p role="status" className="mt-2 text-sm">{copyMessage}</p>
    </dialog>
  </>;
}
