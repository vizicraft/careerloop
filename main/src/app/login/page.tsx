"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { AppShell } from "@/components/AppShell";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextRaw = searchParams.get("next") || "";
  const nextDest = nextRaw.startsWith("/") ? nextRaw : "/account";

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
    if (!email.trim() || !password) {
      setErr("Please enter your email and password.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not log in.");
      window.location.href = nextDest;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not log in.");
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <p className="eyebrow">Welcome back</p>
      <h1>Log in</h1>
      <p className="lead">Access your saved jobs, events, and account settings.</p>
      <div className="form-card">
        <form className="stack" method="post" onSubmit={(e) => void onSubmit(e)} noValidate>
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
              autoComplete="current-password"
              maxLength={128}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {err ? <div className="msg error">{err}</div> : null}
          <button className="btn primary" type="submit" disabled={loading}>
            {loading ? "Logging in..." : "Log in"}
          </button>
        </form>
        <p className="muted" style={{ marginTop: 18 }}>
          New to CareerLoop? <Link href="/register">Create an account</Link>.
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <AppShell active="login">
      <React.Suspense fallback={<div className="container muted">Loading...</div>}>
        <LoginForm />
      </React.Suspense>
    </AppShell>
  );
}
