"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { request } from "@/lib/api";
import { Button } from "@/components/ui/button";

type Profile = { email: string; display_name: string | null };

export default function BuyerProfile() {
  const [profile, setProfile] = useState<Profile>();
  const [name, setName] = useState("");
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    request<Profile>("/api/v1/buyer/profile", { signal: controller.signal }).then((account) => {
      setProfile(account);
      setName(account.display_name ?? "");
    }).catch(() => {
      if (!controller.signal.aborted) setStatus("Profile unavailable. Sign in and try again.");
    });
    return () => controller.abort();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const account = await request<Profile>("/api/v1/buyer/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ display_name: name.trim() || null }),
      });
      setName(account.display_name ?? "");
      setStatus("Profile saved.");
    } catch {
      setStatus("Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section lang="en" className="mx-auto grid max-w-md gap-4">
      <h1 className="display">Profile</h1>
      <div className="flex gap-4">
        <Link className="underline" href="/account/orders">My orders</Link>
        <Link className="underline" href="/login">Manage session</Link>
      </div>
      {!profile && !status && <p role="status">Loading profile…</p>}
      {profile && (
        <form onSubmit={save} className="grid gap-4">
          <p>{profile.email}</p>
          <label className="grid gap-1">Display name
            <input autoComplete="name" value={name} maxLength={100} className="field"
              onChange={(event) => setName(event.target.value)} />
          </label>
          <Button disabled={saving}>Save profile</Button>
        </form>
      )}
      {status && <p role="status">{status}</p>}
    </section>
  );
}
