"use client";

import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth/client";
import { useRouter } from "next/navigation";

export default function SignInPage() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      const result = await authClient.signIn.email({
        email: String(form.get("email")).trim().toLowerCase(),
        password: String(form.get("password")),
      });
      if (result.error) {
        setError("Sign-in failed. Check your credentials and try again.");
        return;
      }
      const next = new URLSearchParams(window.location.search).get("next");
      const destination =
        next &&
        (next === "/orders" ||
          next === "/admin/accounts" ||
          next === "/admin/hub" ||
          next === "/admin/audit" ||
          next === "/shifts" ||
          next === "/rider/shift" ||
          /^\/dispatch(?:\/[A-Za-z0-9_-]+)?$/.test(next) ||
          /^\/rider(?:\/shifts\/[A-Za-z0-9_-]+(?:\/stops\/[A-Za-z0-9_-]+)?)?$/.test(next));
      router.replace(destination ? next : "/");
      router.refresh();
    } catch {
      setError("Sign-in is temporarily unavailable.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-semibold">Sign in to Veylo</h1>
      <form onSubmit={signIn} className="mt-5 grid gap-4">
        <label>Email <input className="block w-full rounded border p-2" name="email" type="email" autoComplete="username" required /></label>
        <label>Password <input className="block w-full rounded border p-2" name="password" type="password" autoComplete="current-password" required /></label>
        {error && <p role="alert">{error}</p>}
        <button className="rounded border p-2" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
      </form>
    </main>
  );
}
