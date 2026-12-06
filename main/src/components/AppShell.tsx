"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { WalletModal } from "./WalletModal";

export function AppShell({
  active,
  children,
}: {
  active?: "jobs" | "events" | "account" | "contact" | "login" | "register" | "admin";
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [loggedIn, setLoggedIn] = React.useState(false);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setLoggedIn(false);
    router.push("/");
    router.refresh();
  };

  return (
    <>
      <header className="site-header">
        <div className="nav">
          <Link className="brand" href="/" aria-label="CareerLoop home">
            <span className="brand-mark">
              <img src="/assets/careerloop-logo.png" alt="" width={28} height={28} />
            </span>
            <span>CareerLoop</span>
          </Link>
          <nav className="nav-links" aria-label="Primary">
            <WalletModal onAuthResolved={setLoggedIn} />
            <Link className={`pill${active === "jobs" ? " active" : ""}`} href="/jobs">
              Jobs
            </Link>
            <Link className={`pill${active === "events" ? " active" : ""}`} href="/events">
              Events
            </Link>
            <a
              className="pill solid interview-desktop-only"
              href="/interview"
              target="_blank"
              rel="noopener noreferrer"
            >
              Interview prep ↗
            </a>
            {loggedIn ? (
              <>
                <Link
                  className={`pill${active === "account" ? " active" : ""}`}
                  href="/account"
                >
                  Account
                </Link>
                <button className="pill" type="button" onClick={() => void handleLogout()}>
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link
                  className={`pill${active === "login" ? " active" : ""}`}
                  href="/login"
                >
                  Log in
                </Link>
                <Link
                  className={`pill solid${active === "register" ? " active" : ""}`}
                  href="/register"
                >
                  Get started
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main>{children}</main>
      <footer className="footer">
        <div className="footer-inner">
          <span>© 2026 CareerLoop</span>
          <span>
            <Link href="/">Home</Link> · <Link href="/jobs">Jobs</Link> ·{" "}
            <Link href="/events">Events</Link> · <Link href="/contact">Contact</Link>
          </span>
        </div>
      </footer>
    </>
  );
}
