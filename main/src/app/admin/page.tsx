"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { AppShell } from "@/components/AppShell";

interface RedeemCode {
  code: string;
  credits: number;
  max_uses: number;
  uses_count: number;
  is_active: boolean;
}

export default function AdminPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = React.useState(false);
  const [codes, setCodes] = React.useState<RedeemCode[]>([]);
  const [credits, setCredits] = React.useState(10);
  const [maxUses, setMaxUses] = React.useState(1);
  const [customCode, setCustomCode] = React.useState("");
  const [msg, setMsg] = React.useState("");

  const loadCodes = React.useCallback(async () => {
    const res = await fetch("/api/wallet/admin/codes", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { codes?: RedeemCode[] };
      setCodes(data.codes || []);
    }
  }, []);

  React.useEffect(() => {
    void fetch("/api/auth/me", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) {
          router.replace("/login?next=/admin");
          return;
        }
        const data = (await r.json()) as { user?: { role: string } };
        if (data.user?.role !== "admin") {
          router.replace("/account");
          return;
        }
        setAuthorized(true);
        void loadCodes();
      })
      .catch(() => router.replace("/login?next=/admin"));
  }, [loadCodes, router]);

  const createCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/wallet/admin/codes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        credits,
        maxUses,
        code: customCode.trim() || undefined,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      code?: RedeemCode;
    };
    if (!res.ok) {
      setMsg(data.error || "Could not create code.");
      return;
    }
    setCustomCode("");
    setMsg(`Created code ${data.code?.code} ($${data.code?.credits})`);
    void loadCodes();
  };

  return (
    <AppShell active="admin">
      <div className="container">
        <p className="eyebrow">Admin</p>
        <h1>CareerLoop Admin</h1>
        {!authorized ? (
          <p className="muted">Checking permissions...</p>
        ) : (
          <div className="form-card" style={{ maxWidth: 720 }}>
            <h2 style={{ marginTop: 0 }}>Gift / Redeem Codes</h2>
            <form className="stack" onSubmit={(e) => void createCode(e)}>
              <div className="split">
                <div className="field">
                  <label htmlFor="rc-usd">Amount ($)</label>
                  <input
                    id="rc-usd"
                    type="number"
                    min={1}
                    max={10000}
                    value={credits}
                    onChange={(e) => setCredits(Number(e.target.value) || 1)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="rc-uses">Max uses</label>
                  <input
                    id="rc-uses"
                    type="number"
                    min={1}
                    max={100000}
                    value={maxUses}
                    onChange={(e) => setMaxUses(Number(e.target.value) || 1)}
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="rc-code">Custom code (optional)</label>
                <input
                  id="rc-code"
                  type="text"
                  placeholder="Leave blank to auto-generate (e.g. CL-XXXXXX)"
                  value={customCode}
                  onChange={(e) => setCustomCode(e.target.value)}
                />
              </div>
              {msg ? <div className="msg ok">{msg}</div> : null}
              <button className="btn primary" type="submit">
                Generate redeem code
              </button>
            </form>

            <div className="table-wrap" style={{ marginTop: 20 }}>
              <table>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Value</th>
                    <th>Uses</th>
                    <th>Active</th>
                  </tr>
                </thead>
                <tbody>
                  {codes.map((c) => (
                    <tr key={c.code}>
                      <td>
                        <strong>{c.code}</strong>
                      </td>
                      <td>${c.credits}</td>
                      <td>
                        {c.uses_count}/{c.max_uses}
                      </td>
                      <td>{c.is_active ? "Yes" : "No"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
