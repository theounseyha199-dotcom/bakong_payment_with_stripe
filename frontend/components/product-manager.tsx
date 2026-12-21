"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ProductPhoto } from "@/components/product-photo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, LoadingRows, PageHeading } from "@/components/shop-ui";
import { Notice } from "@/components/notice";
import { productBody, type AdminProduct, type ProductDraft } from "@/lib/admin-products";
import { request } from "@/lib/api";
import { money } from "@/lib/payment";

const endpoint = "/admin/products/api";
const pageSize = 20;
const blank: ProductDraft = { name: "", description: "", USD: "", KHR: "", is_active: true };
const messages: Record<string, string> = {
  admin_products_route_missing: "Backend គ្មាន Admin Products route។ សូមពិនិត្យ port 8001 ហើយ restart FastAPI ពី project នេះ។",
  product_not_found: "រកផលិតផលនេះមិនឃើញ។ សូមផ្ទុកបញ្ជីឡើងវិញ។",
  product_image_not_found: "ផលិតផលនេះគ្មានរូបភាពដែលបានរក្សាទុក។",
  origin_not_allowed: "សូមបើក Admin តាម localhost:3000 ឬអាសយដ្ឋានដែលបានកំណត់សម្រាប់ Admin។",
  image_too_large: "រូបភាពធំជាងទំហំដែលអនុញ្ញាត។",
  image_dimensions_too_large: "ទទឹង កម្ពស់ ឬចំនួន pixels ធំពេក។",
  unsupported_or_invalid_image: "សូមប្រើរូបភាព JPEG, PNG ឬ WebP ដែលត្រឹមត្រូវ។",
  corrupted_image: "ឯកសាររូបភាពខូច។",
  animated_images_not_supported: "សូមជ្រើសរូបភាពដែលគ្មាន animation។",
  admin_sign_in_required: "Admin session បានផុតកំណត់។ សូមចូលម្ដងទៀត។",
  product_service_unavailable: "មិនអាចភ្ជាប់ទៅ Product API បាន។",
};

async function upload(id: number, file: File) {
  const body = new FormData();
  body.set("file", file);
  return request<AdminProduct>(`${endpoint}/${id}/image`, { method: "POST", body });
}

async function mutate(path: string, method: "DELETE") {
  const response = await fetch(path, { method, credentials: "same-origin", signal: AbortSignal.timeout(25000) });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.detail || "product_service_unavailable");
  }
}

export function ProductManager() {
  const [products, setProducts] = useState<AdminProduct[]>();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [before, setBefore] = useState<number>();
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<AdminProduct | "new" | null>(null);
  const [draft, setDraft] = useState<ProductDraft>(blank);
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const processing = useRef(false);
  const editor = useRef<HTMLElement>(null);
  useEffect(() => {
    const queryParams = new URLSearchParams({ limit: String(pageSize + 1), q: query });
    if (before) queryParams.set("before", String(before));
    let active = true;
    request<AdminProduct[]>(`${endpoint}?${queryParams}`)
      .then((rows) => { if (active) setProducts(rows); })
      .catch((error) => { if (active) setError(messages[error.message] || "មិនអាចផ្ទុកផលិតផលបាន។"); });
    return () => { active = false; };
  }, [query, before, reload]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function open(product: AdminProduct | "new") {
    setEditing(product);
    setDraft(product === "new" ? blank : {
      ...blank, name: product.name, description: product.description,
      [product.currency]: product.currency === "KHR" ? product.price.split(".")[0] : product.price, is_active: product.is_active,
    });
    setFile(undefined);
    setPreview("");
    setError("");
    setStatus("");
    requestAnimationFrame(() => editor.current?.querySelector<HTMLInputElement>("input")?.focus());
  }

  function choose(image: File | undefined) {
    if (!image || processing.current) return;
    if (image.size > 20 * 1024 * 1024) { setError(messages.image_too_large); return; }
    setFile(image);
    setPreview(URL.createObjectURL(image));
    setError("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || processing.current) return;
    processing.current = true;
    setBusy(true);
    setError("");
    setStatus("");
    let saved: AdminProduct[] = [];
    try {
      const body = productBody(draft, editing === "new" ? undefined : editing.currency);
      const json = { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
      saved = editing === "new"
        ? await request<AdminProduct[]>(endpoint, { ...json, method: "POST" })
        : [await request<AdminProduct>(`${endpoint}/${editing.id}`, { ...json, method: "PATCH" })];
      if (file) {
        for (let index = 0; index < saved.length; index++) {
          saved[index] = await upload(saved[index].id, file);
        }
      }
      setStatus("បានរក្សាទុកផលិតផល។");
      setEditing(null);
      setFile(undefined);
      setPreview("");
    } catch (reason) {
      const message = (reason as Error).message;
      if (saved.length) {
        setStatus("បានរក្សាទុកព័ត៌មានផលិតផល។ សូមពិនិត្យ ឬសាក upload រូបភាពឡើងវិញពីបញ្ជី។");
        setEditing(null);
        setFile(undefined);
        setPreview("");
      }
      setError(messages[message] || message);
    } finally {
      if (saved.length) { setProducts(undefined); setReload((value) => value + 1); }
      processing.current = false;
      setBusy(false);
    }
  }

  async function remove(product: AdminProduct, image: boolean) {
    if (processing.current) return;
    if (!window.confirm(image ? "លុបរូបភាពផលិតផលនេះ?" : "បិទការលក់ផលិតផលនេះ?")) return;
    processing.current = true;
    setBusy(true);
    setError("");
    try {
      await mutate(`${endpoint}/${product.id}${image ? "/image" : ""}`, "DELETE");
      setStatus(image ? "បានលុបរូបភាព។" : "បានបិទការលក់។");
      setEditing(null);
      setProducts(undefined);
      setReload((value) => value + 1);
    } catch (reason) {
      const message = (reason as Error).message;
      setError(messages[message] || message);
    } finally {
      processing.current = false;
      setBusy(false);
    }
  }

  return <>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <PageHeading title="គ្រប់គ្រងផលិតផល" description="តម្លៃ USD និង KHR រក្សាទុកជាជួរផ្សេងគ្នា។" />
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline"><Link href="/admin">Transactions</Link></Button>
        <Button onClick={() => open("new")} disabled={busy}>បង្កើតផលិតផល</Button>
      </div>
    </div>
    {error && <Notice>{error}</Notice>}
    {status && <p role="status" className="mb-4 text-primary">{status}</p>}
    {editing && <Card className="mb-6" ref={editor}>
      <h2 className="display mb-4">{editing === "new" ? "បង្កើតផលិតផល" : "កែផលិតផល"}</h2>
      <form onSubmit={save} className="grid gap-5 md:grid-cols-[1fr_18rem]">
        <fieldset disabled={busy} className="grid gap-4">
          <label className="grid gap-1">ឈ្មោះ<input className="field" maxLength={80} required value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
          <label className="grid gap-1">សេចក្ដីពិពណ៌នា<textarea className="field" rows={3} maxLength={255} value={draft.description}
            onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["USD", "KHR"] as const).filter((code) => editing === "new" || editing.currency === code).map((code) =>
              <label className="grid gap-1" key={code}>តម្លៃ {code}
                <input className="field" inputMode={code === "USD" ? "decimal" : "numeric"}
                  placeholder={code === "USD" ? "0.01" : "100"} value={draft[code]}
                  onChange={(event) => setDraft({ ...draft, [code]: event.target.value })} />
              </label>)}
          </div>
          <label className="flex items-center gap-2"><input type="checkbox" checked={draft.is_active}
            onChange={(event) => setDraft({ ...draft, is_active: event.target.checked })} />បង្ហាញក្នុងម៉ឺនុយ</label>
        </fieldset>
        <fieldset disabled={busy} className="grid gap-3">
          {preview ? <div className="aspect-[3/2] rounded-xl bg-muted bg-contain bg-center bg-no-repeat"
            role="img" aria-label="រូបភាពសម្រាប់ផ្ទៀងផ្ទាត់មុន upload" style={{ backgroundImage: `url(${preview})` }} />
            : <ProductPhoto name={draft.name || "GM Coffee"} url={editing === "new" ? null : editing.image_url} className="aspect-square rounded-xl" />}
          <label className="grid gap-2 rounded-xl border border-dashed border-border p-3 text-base"
            onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
              event.preventDefault();
              choose(event.dataTransfer.files[0]);
            }}>
            អូសរូបភាពមកទីនេះ ឬជ្រើសឯកសារ JPEG, PNG ឬ WebP
            <input type="file" accept="image/jpeg,image/png,image/webp" className="w-full"
              onChange={(event) => choose(event.target.files?.[0])} />
          </label>
          {file && <Button type="button" variant="outline" onClick={() => { setFile(undefined); setPreview(""); }}>ដករូបភាពដែលបានជ្រើស</Button>}
          {editing !== "new" && editing.image_url && <Button type="button" variant="outline" onClick={() => void remove(editing, true)}>លុបរូបភាពដែលបានរក្សាទុក</Button>}
        </fieldset>
        <div className="flex flex-wrap gap-2 md:col-span-2">
          <Button type="submit" disabled={busy}>{busy ? (file ? "កំពុងរក្សាទុក និង upload…" : "កំពុងរក្សាទុក…") : "រក្សាទុក"}</Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => { setEditing(null); setPreview(""); setFile(undefined); }}>បោះបង់</Button>
        </div>
      </form>
    </Card>}
    <form className="mb-4 flex flex-wrap gap-2" onSubmit={(event) => {
      event.preventDefault();
      setProducts(undefined);
      setError("");
      setQuery(search.trim());
      setBefore(undefined);
      setReload((value) => value + 1);
    }}>
      <label htmlFor="product-search" className="sr-only">ស្វែងរកផលិតផល</label>
      <input id="product-search" type="search" maxLength={80} className="field" placeholder="ស្វែងរកផលិតផល" value={search}
        onChange={(event) => setSearch(event.target.value)} />
      <Button variant="outline" type="submit">ស្វែងរក</Button>
    </form>
    {!products && !error && <LoadingRows label="កំពុងផ្ទុកផលិតផល…" />}
    {products?.length === 0 && <EmptyState message="គ្មានផលិតផលក្នុងទំព័រនេះ។" />}
    {!!products?.length && <Card>
      <div className="overflow-x-auto" role="region" aria-label="តារាងផលិតផល" tabIndex={0}>
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead><tr>{["ផលិតផល", "USD", "KHR", "ស្ថានភាព", "សកម្មភាព"].map((label) => <th scope="col" key={label} className="p-3">{label}</th>)}</tr></thead>
          <tbody>{products.slice(0, pageSize).map((product) => <tr className="border-t border-border" key={product.id}>
            <td className="p-3"><div className="flex items-center gap-3">
              <ProductPhoto name={product.name} url={product.image_url} className="size-12 shrink-0 rounded-lg text-xs" sizes="48px" />
              <span className="font-medium">{product.name}</span>
            </div></td>
            {(["USD", "KHR"] as const).map((code) => <td key={code} className="amount p-3">{product.currency === code ? money(product.price, code) : "—"}</td>)}
            <td className="p-3">{product.is_active ? "សកម្ម" : "បានបិទ"}</td>
            <td className="p-3"><div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={busy} onClick={() => open(product)}>កែ / ប្ដូររូបភាព</Button>
              {product.is_active && <Button variant="outline" disabled={busy} onClick={() => void remove(product, false)}>បិទការលក់</Button>}
            </div></td>
          </tr>)}</tbody>
        </table>
      </div>
    </Card>}
    <div className="mt-4 flex gap-2">
      {before && <Button variant="outline" onClick={() => { setProducts(undefined); setBefore(undefined); }}>ទំព័រដំបូង</Button>}
      {products && products.length > pageSize &&
        <Button variant="outline" onClick={() => { setProducts(undefined); setBefore(products[pageSize - 1].id); }}>ទំព័របន្ទាប់</Button>}
    </div>
  </>;
}
