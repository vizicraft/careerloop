"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { AppShell } from "@/components/AppShell";

interface UserInfo {
  id: string;
  name: string;
  email: string;
  role: string;
}

export default function AccountPage() {
  const router = useRouter();
  const [user, setUser] = React.useState<UserInfo | null>(null);

  React.useEffect(() => {
    void fetch("/api/auth/me", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) {
          router.replace("/login?next=/account");
          return;
        }
        const data = (await r.json()) as { user?: UserInfo };
        if (!data.user) {
          router.replace("/login?next=/account");
          return;
        }
        setUser(data.user);
      })
      .catch(() => {
        router.replace("/login?next=/account");
      });
  }, [router]);

  return (
    <AppShell active="account">
      <div className="container">
        <p className="eyebrow">Account</p>
        <h1>Your account</h1>
        <p className="lead">Manage your CareerLoop session and access opportunities.</p>
        <div className="form-card">
          {!user ? (
            <div className="muted">Loading account...</div>
          ) : (
            <div className="stack">
              <div>
                <div className="muted" style={{ fontSize: 13 }}>
                  Name
                </div>
                <div>{user.name}</div>
              </div>
              <div>
                <div className="muted" style={{ fontSize: 13 }}>
                  Email
                </div>
                <div>{user.email}</div>
              </div>
              <div>
                <div className="muted" style={{ fontSize: 13 }}>
                  Role
                </div>
                <div>{user.role}</div>
              </div>
              <div className="actions" style={{ marginTop: 8 }}>
                <Link className="btn primary" href="/jobs">
                  Browse jobs
                </Link>
                <Link className="btn" href="/events">
                  Browse events
                </Link>
                {user.role === "admin" ? (
                  <Link className="btn" href="/admin">
                    Admin
                  </Link>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
