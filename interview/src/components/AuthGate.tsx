"use client";

import * as React from "react";

interface AuthGateState {
  status:
    | "checking"
    | "mobile_blocked"
    | "incomplete_profile"
    | "authenticated"
    | "unauthenticated";
  loginUrl: string;
  profileUrl: string;
}

function isMobileViewportOrUA(): boolean {
  if (typeof window === "undefined") return false;
  if (window.innerWidth < 768) return true;
  return /Android|webOS|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent,
  );
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AuthGateState>({
    status: "checking",
    loginUrl: "https://www.careerloop.co.in/login?next=/interview",
    profileUrl: "https://www.careerloop.co.in/account",
  });

  React.useEffect(() => {
    let cancelled = false;
    let redirectTimer: number | undefined;

    if (isMobileViewportOrUA()) {
      setState((prev) => ({ ...prev, status: "mobile_blocked" }));
      return;
    }

    const onResize = () => {
      if (isMobileViewportOrUA()) {
        setState((prev) => ({ ...prev, status: "mobile_blocked" }));
      }
    };
    window.addEventListener("resize", onResize);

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
          profileCompleted?: boolean;
          loginUrl?: string;
          profileUrl?: string;
        };
        if (cancelled) return;

        const baseLogin = data.loginUrl || "https://www.careerloop.co.in/login";
        const targetLogin = baseLogin.includes("?")
          ? baseLogin
          : `${baseLogin}?next=/interview`;
        const targetProfile = data.profileUrl || "https://www.careerloop.co.in/account";

        if (res.ok && data.authenticated) {
          if (data.profileCompleted === false) {
            setState({
              status: "incomplete_profile",
              loginUrl: targetLogin,
              profileUrl: targetProfile,
            });
            redirectTimer = window.setTimeout(() => {
              window.location.replace(targetProfile);
            }, 2200);
            return;
          }
          setState({
            status: "authenticated",
            loginUrl: targetLogin,
            profileUrl: targetProfile,
          });
          return;
        }

        setState({
          status: "unauthenticated",
          loginUrl: targetLogin,
          profileUrl: targetProfile,
        });
        redirectTimer = window.setTimeout(() => {
          window.location.replace(targetLogin);
        }, 2000);
      } catch {
        if (cancelled) return;
        const targetLogin = "https://www.careerloop.co.in/login?next=/interview";
        setState({
          status: "unauthenticated",
          loginUrl: targetLogin,
          profileUrl: "https://www.careerloop.co.in/account",
        });
        redirectTimer = window.setTimeout(() => {
          window.location.replace(targetLogin);
        }, 2000);
      }
    }

    void checkAuth();
    return () => {
      cancelled = true;
      window.removeEventListener("resize", onResize);
      if (redirectTimer !== undefined) window.clearTimeout(redirectTimer);
    };
  }, []);

  if (state.status === "mobile_blocked") {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f7f5f0] px-6 text-[#1a1917]">
        <div className="w-full max-w-md rounded-2xl border border-[#e5dfd3] bg-white p-7 shadow-sm">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#b84a27] font-mono text-[15px] font-semibold text-white">
              CL
            </span>
            <span className="text-[19px] font-semibold tracking-tight">CareerLoop</span>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <strong>Switch to desktop:</strong> CareerLoop Interview Prep is not available on mobile.
          </div>
          <p className="mt-3 text-xs text-[#57534e]">
            Please open <strong>interview.careerloop.co.in</strong> on a desktop or laptop browser to start an interview.
          </p>
          <a
            href="https://www.careerloop.co.in"
            className="mt-5 inline-flex w-full items-center justify-center rounded-lg bg-[#1a1917] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#33312e]"
          >
            Back to CareerLoop
          </a>
        </div>
      </div>
    );
  }

  if (state.status === "incomplete_profile") {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f7f5f0] px-6 text-[#1a1917]">
        <div className="w-full max-w-md rounded-2xl border border-[#e5dfd3] bg-white p-7 shadow-sm">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#b84a27] font-mono text-[15px] font-semibold text-white">
              CL
            </span>
            <span className="text-[19px] font-semibold tracking-tight">CareerLoop</span>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <strong>Profile incomplete:</strong> Upload your resume and fill in your college, degree, gender, and phone details to unlock Interview Prep.
          </div>
          <p className="mt-3 text-xs text-[#57534e]">
            Redirecting you to your CareerLoop account…
          </p>
          <a
            href={state.profileUrl}
            className="mt-5 inline-flex w-full items-center justify-center rounded-lg bg-[#1a1917] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#33312e]"
          >
            Complete Profile
          </a>
        </div>
      </div>
    );
  }

  if (state.status === "authenticated") {
    return <>{children}</>;
  }

  if (state.status === "checking") {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f7f5f0] px-6 text-[#1a1917]">
        <div className="text-center">
          <img
            src="/careerloop-logo.png"
            alt="CareerLoop"
            width={40}
            height={40}
            className="mx-auto mb-3 h-10 w-10 rounded-lg object-contain"
          />
          <p className="text-sm text-[#57534e]">Checking CareerLoop session…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#f7f5f0] px-6 text-[#1a1917]">
      <div className="w-full max-w-md rounded-2xl border border-[#e5dfd3] bg-white p-7 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <img
            src="/careerloop-logo.png"
            alt="CareerLoop"
            width={40}
            height={40}
            className="h-10 w-10 rounded-lg object-contain"
          />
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
