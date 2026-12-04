"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function AdminLogin() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setError(body.error ?? "Login failed.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="mx-auto mt-16 max-w-sm space-y-4 rounded-2xl border-[1.5px] border-[#24212B] bg-[#FFFBF4] p-6"
    >
      <p className="font-mono-data text-xs uppercase tracking-wider text-[#59415F]">Rally</p>
      <h1 className="font-display text-2xl font-bold">Admin sign in</h1>
      <label className="block text-sm font-medium">
        Password
        <input
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2"
          required
        />
      </label>
      {error && <p role="alert" className="text-sm text-[#B23A2B]">{error}</p>}
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-xl bg-[#1F5C46] px-4 py-2.5 font-semibold text-white disabled:opacity-60"
      >
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
