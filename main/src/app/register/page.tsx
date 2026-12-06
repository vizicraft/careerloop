"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { AppShell } from "@/components/AppShell";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextRaw = searchParams.get("next") || "";
  const nextDest = nextRaw.startsWith("/") ? nextRaw : "/account";

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [err, setErr] = React.useState("");

  React.useEffect(() => {
    void fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => {
        if (r.ok) router.replace(nextDest);
      })
      .catch(() => {});
  }, [nextDest, router]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    if (!name.trim() || !email.trim() || !password) {
      setErr("Please fill in all fields.");
      return;
    }
    if (password.length < 8) {
      setErr("Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        issues?: { message: string }[];
      };
      if (!res.ok) {
        throw new Error(data.issues?.[0]?.message || data.error || "Could not create account.");
      }
      window.location.href = nextDest;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not create account.");
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <p className="eyebrow">Get started</p>
      <h1>Create your account</h1>
      <p className="lead">Save jobs and events, and keep your next move organized in one place.</p>
      <div className="form-card">
        <form className="stack" method="post" onSubmit={(e) => void onSubmit(e)} noValidate>
          <div className="field">
            <label htmlFor="name">Full name</label>
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              maxLength={80}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={200}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <span className="muted" style={{ fontSize: 13 }}>
              At least 8 characters.
            </span>
          </div>
          {err ? <div className="msg error">{err}</div> : null}
          <button className="btn primary" type="submit" disabled={loading}>
            {loading ? "Creating account..." : "Create account"}
          </button>
        </form>
        <p className="muted" style={{ marginTop: 18 }}>
          Already have an account? <Link href="/login">Log in</Link>.
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <AppShell active="register">
      <React.Suspense fallback={<div className="container muted">Loading...</div>}>
        <RegisterForm />
      </React.Suspense>
    </AppShell>
  );
}
