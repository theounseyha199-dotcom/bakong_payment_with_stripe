"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

type Account = { email: string; role: string };

export function AccountForm({ register = false }: { register?: boolean }) {
  const [account, setAccount] = useState<Account | null>();
  const [feedback, setFeedback] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/v1/auth/me", { signal: controller.signal })
      .then(async (result) => setAccount(result.ok ? await result.json() : null))
      .catch(() => {
        if (!controller.signal.aborted) {
          setAccount(null);
          setFeedback("The account service is unavailable.");
        }
      });
    return () => controller.abort();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const credentials = Object.fromEntries(new FormData(event.currentTarget));
    setPending(true);
    setFeedback("");
    try {
      const result = await fetch(register ? "/api/v1/auth/register" : "/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      });
      if (result.ok && register) {
        setFeedback("Account created. You can now sign in.");
      } else if (result.ok) {
        setAccount(await result.json());
      }
      else setFeedback(result.status === 429 ? "Too many attempts. Try again soon." :
        register ? "Registration failed. Check your details." : "Sign-in failed.");
    } catch {
      setFeedback("The account service is unavailable.");
    } finally {
      setPending(false);
    }
  }

  async function logout() {
    setPending(true);
    try {
      const result = await fetch("/api/v1/auth/logout", { method: "POST" });
      if (!result.ok) throw new Error("Logout failed");
      setAccount(null);
      setFeedback("");
    } catch {
      setFeedback("Sign-out failed. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section lang="en" className="mx-auto grid max-w-md gap-6 py-12">
      <h1 className="text-3xl font-semibold">{register ? "Create a buyer account" : "Sign in to GM Coffee"}</h1>
      {account === undefined ? <p role="status">Checking your session…</p> : account ? (
        <>
          <p>{account.role === "BUYER" ? `Signed in as ${account.email}` : "A Buyer account is required."}</p>
          {account.role === "BUYER" && <nav className="flex flex-wrap gap-4">
            <Link className="underline" href="/account/orders">My orders</Link>
            <Link className="underline" href="/cart">Return to cart</Link>
          </nav>}
          <button className="min-h-11 rounded-md bg-primary px-4 text-primary-foreground" disabled={pending} onClick={logout}>
            Sign out
          </button>
        </>
      ) : (
        <form onSubmit={submit} className="grid gap-4">
          <label className="grid gap-2">Email
            <input className="min-h-11 rounded-md border px-3" type="email" name="email" autoComplete="username" required />
          </label>
          <label className="grid gap-2">Password
            <input className="min-h-11 rounded-md border px-3" type="password" name="password" autoComplete={register ? "new-password" : "current-password"}
              minLength={12} maxLength={128} required />
          </label>
          <button className="min-h-11 rounded-md bg-primary px-4 text-primary-foreground" disabled={pending}>
            {pending ? "Submitting…" : register ? "Create account" : "Sign in"}
          </button>
        </form>
      )}
      <p role="status">{feedback}</p>
    {!account && <Link className="underline" href={register ? "/login" : "/register"}>
        {register ? "Sign in" : "Create an account"}
      </Link>}
    </section>
  );
}
