"use client";

import * as React from "react";

interface AuthGateState {
  status: "checking" | "authenticated" | "unauthenticated";
  loginUrl: string;
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AuthGateState>({
    status: "checking",
    loginUrl: "https://www.careerloop.co.in/login.html?next=/interview.html",
  });

  React.useEffect(() => {
    let cancelled = false;
    let redirectTimer: number | undefined;

    async function checkAuth() {
      try {
        const params = new URLSearchParams(window.location.search);
        const token = params.get("token");
        if (token) {
          await fetch("/api/wallet", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token }),
          }).catch(() => {});
          params.delete("token");
          const nextUrl = `${window.location.pathname}${
            params.toString() ? `?${params.toString()}` : ""
          }${window.location.hash}`;
          window.history.replaceState({}, "", nextUrl);
        }

        const res = await fetch("/api/wallet", { cache: "no-store" });
        const data = (await res.json().catch(() => ({}))) as {
          authenticated?: boolean;
          loginUrl?: string;
        };
        if (cancelled) return;

        const baseLogin = data.loginUrl || "https://www.careerloop.co.in/login.html";
        const targetLogin = baseLogin.includes("?")
          ? baseLogin
          : `${baseLogin}?next=/interview.html`;

        if (res.ok && data.authenticated) {
          setState({ status: "authenticated", loginUrl: targetLogin });
          return;
        }

        setState({ status: "unauthenticated", loginUrl: targetLogin });
        redirectTimer = window.setTimeout(() => {
          window.location.replace(targetLogin);
        }, 2000);
      } catch {
        if (cancelled) return;
        const targetLogin = "https://www.careerloop.co.in/login.html?next=/interview.html";
        setState({ status: "unauthenticated", loginUrl: targetLogin });
        redirectTimer = window.setTimeout(() => {
          window.location.replace(targetLogin);
        }, 2000);
      }
    }

    void checkAuth();
    return () => {
      cancelled = true;
      if (redirectTimer !== undefined) window.clearTimeout(redirectTimer);
    };
  }, []);

  if (state.status === "authenticated") {
    return <>{children}</>;
  }

  if (state.status === "checking") {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f7f5f0] px-6 text-[#1a1917]">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[#b84a27] font-mono text-[15px] font-semibold text-white">
            CL
          </div>
          <p className="text-sm text-[#57534e]">Checking CareerLoop session…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#f7f5f0] px-6 text-[#1a1917]">
      <div className="w-full max-w-md rounded-2xl border border-[#e5dfd3] bg-white p-7 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#b84a27] font-mono text-[15px] font-semibold text-white">
            CL
          </span>
          <span className="text-[19px] font-semibold tracking-tight">CareerLoop</span>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <strong>Authentication required:</strong> Please log in on CareerLoop to access Interview Prep.
        </div>
        <p className="mt-3 text-xs text-[#57534e]">
          Redirecting you to the CareerLoop login page…
        </p>
        <a
          href={state.loginUrl}
          className="mt-5 inline-flex w-full items-center justify-center rounded-lg bg-[#1a1917] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#33312e]"
        >
          Go to Login
        </a>
      </div>
    </div>
  );
}
