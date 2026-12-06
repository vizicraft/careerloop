"use client";

import Link from "next/link";
import * as React from "react";
import { createPortal } from "react-dom";

export interface WalletInfo {
  daily_free_credits: number;
  paid_credits: number;
  total_credits: number;
}

export interface WalletTx {
  id: string;
  type: string;
  amount: number;
  status: string;
  created_at: string;
}

const PRESETS = [5, 10, 25, 50];

function fmtShortDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function WalletModal({
  onAuthResolved,
}: {
  onAuthResolved?: (loggedIn: boolean) => void;
}) {
  const [loaded, setLoaded] = React.useState(false);
  const [wallet, setWallet] = React.useState<WalletInfo | null>(null);
  const [txs, setTxs] = React.useState<WalletTx[]>([]);
  const [fxRate, setFxRate] = React.useState(85);
  const [open, setOpen] = React.useState(false);
  const [amount, setAmount] = React.useState(10);
  const [submitting, setSubmitting] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [redeeming, setRedeeming] = React.useState(false);
  const [errMsg, setErrMsg] = React.useState("");
  const [okMsg, setOkMsg] = React.useState("");

  const loadWallet = React.useCallback(async () => {
    try {
      const res = await fetch("/api/wallet", { cache: "no-store" });
      if (!res.ok) {
        setWallet(null);
        setLoaded(true);
        onAuthResolved?.(false);
        return;
      }
      const data = (await res.json()) as {
        wallet?: WalletInfo;
        transactions?: WalletTx[];
        usdToInrRate?: number;
      };
      if (data.wallet) {
        setWallet(data.wallet);
        setTxs(data.transactions || []);
        if (data.usdToInrRate) setFxRate(Number(data.usdToInrRate));
        onAuthResolved?.(true);
      }
    } catch {
      setWallet(null);
      onAuthResolved?.(false);
    } finally {
      setLoaded(true);
    }
  }, [onAuthResolved]);

  React.useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  React.useEffect(() => {
    if (!wallet) return;
    const params = new URLSearchParams(window.location.search);
    const wStatus = params.get("wallet");
    if (wStatus || window.location.hash === "#wallet") {
      setOpen(true);
      if (wStatus === "success") {
        setOkMsg(`Recharge successful! Added $${params.get("credits") || ""} to your wallet.`);
      } else if (wStatus) {
        setErrMsg("Payment was not completed or could not be verified.");
      }
    }
  }, [wallet]);

  const handlePayu = async () => {
    setErrMsg("");
    setOkMsg("");
    if (!Number.isInteger(amount) || amount < 1 || amount > 1000) {
      setErrMsg("Enter a whole dollar amount between $1 and $1000.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/wallet/recharge/payu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credits: amount }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        actionUrl?: string;
        fields?: Record<string, string>;
      };
      if (!res.ok || !data.actionUrl || !data.fields) {
        throw new Error(data.error || "Could not start PayU recharge.");
      }
      const form = document.createElement("form");
      form.method = "POST";
      form.action = data.actionUrl;
      form.style.display = "none";
      for (const [k, v] of Object.entries(data.fields)) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = k;
        input.value = String(v ?? "");
        form.appendChild(input);
      }
      document.body.appendChild(form);
      form.submit();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Could not start PayU recharge.");
      setSubmitting(false);
    }
  };

  const handleRedeem = async () => {
    setErrMsg("");
    setOkMsg("");
    const trimmed = code.trim();
    if (!trimmed) {
      setErrMsg("Enter a gift or redeem code.");
      return;
    }
    setRedeeming(true);
    try {
      const res = await fetch("/api/wallet/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        creditsAdded?: number;
        wallet?: WalletInfo;
      };
      if (!res.ok) throw new Error(data.error || "Could not redeem code.");
      setCode("");
      if (data.wallet) setWallet(data.wallet);
      setOkMsg(`Redeemed +$${data.creditsAdded}!`);
      void loadWallet();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Could not redeem code.");
    } finally {
      setRedeeming(false);
    }
  };

  if (!loaded) return null;

  if (!wallet) {
    return (
      <Link className="cl-wallet-pill" href="/login?next=/account%23wallet">
        <span>Claim $10 now</span>
      </Link>
    );
  }

  const inrPreview = (Math.max(1, amount || 0) * fxRate).toFixed(2);

  return (
    <>
      <button
        type="button"
        className="cl-wallet-pill"
        onClick={() => {
          setOpen(true);
          void loadWallet();
        }}
        title={`$${wallet.total_credits} balance ($${wallet.daily_free_credits} daily + $${wallet.paid_credits} paid)`}
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
          <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
        </svg>
        <span>
          Wallet · <strong>${wallet.total_credits}</strong>
        </span>
        <span className="cl-wallet-pill__badge" aria-hidden="true">
          +
        </span>
      </button>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              className="cl-wallet-modal"
              onClick={(e) => {
                if (e.target === e.currentTarget) setOpen(false);
              }}
            >
              <div
                className="cl-wallet-card"
                role="dialog"
                aria-modal="true"
                aria-labelledby="cl-wallet-title"
              >
                <div className="cl-wallet-card__head">
                  <h2 className="cl-wallet-card__title" id="cl-wallet-title">
                    CareerLoop Wallet
                  </h2>
                  <button
                    type="button"
                    className="cl-wallet-card__close"
                    onClick={() => setOpen(false)}
                    aria-label="Close"
                  >
                    ×
                  </button>
                </div>
                <div className="cl-wallet-stats">
                  <div className="cl-wallet-stat">
                    <span>Total</span>
                    <strong>${wallet.total_credits}</strong>
                  </div>
                  <div className="cl-wallet-stat">
                    <span>Daily Free</span>
                    <strong>${wallet.daily_free_credits}</strong>
                  </div>
                  <div className="cl-wallet-stat">
                    <span>Paid</span>
                    <strong>${wallet.paid_credits}</strong>
                  </div>
                </div>
                <div className="cl-wallet-presets">
                  {PRESETS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={`cl-wallet-preset${amount === p ? " is-active" : ""}`}
                      onClick={() => setAmount(p)}
                    >
                      ${p}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  step={1}
                  value={amount}
                  onChange={(e) =>
                    setAmount(Math.max(1, Math.min(1000, Math.floor(Number(e.target.value) || 1))))
                  }
                  className="cl-wallet-input"
                  aria-label="Recharge amount in USD"
                  placeholder="Amount in USD ($)"
                />
                <button
                  type="button"
                  className="cl-wallet-submit"
                  disabled={submitting}
                  onClick={() => void handlePayu()}
                >
                  {submitting ? "Redirecting to PayU..." : `Recharge $${amount} via PayU`}
                </button>
                <p className="cl-wallet-note" style={{ marginTop: 6, textAlign: "center" }}>
                  PayU checkout converts ${amount} USD → ₹{inrPreview} INR (₹{fxRate}/USD)
                </p>
                <div className="cl-wallet-redeem">
                  <input
                    type="text"
                    maxLength={40}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="cl-wallet-input"
                    aria-label="Redeem gift or promo code"
                    placeholder="Gift / redeem code (e.g. CL-XXXX)"
                  />
                  <button
                    type="button"
                    disabled={redeeming}
                    onClick={() => void handleRedeem()}
                  >
                    {redeeming ? "Redeeming..." : "Redeem"}
                  </button>
                </div>
                {errMsg ? <p className="cl-wallet-err">{errMsg}</p> : null}
                {okMsg ? <p className="cl-wallet-ok">{okMsg}</p> : null}
                <a
                  className="cl-wallet-cta"
                  href="/interview"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Start Interview ($1)
                </a>
                <p className="cl-wallet-mobile-only">
                  Switch to a desktop browser to launch Interview Prep.
                </p>
                <div className="cl-wallet-history">
                  <p className="cl-wallet-history__title">Recent wallet activity</p>
                  <div className="cl-wallet-history__list">
                    {txs.length ? (
                      txs.slice(0, 8).map((t) => (
                        <div key={t.id} className="cl-wallet-tx">
                          <span>
                            {t.type} · {t.status}
                          </span>
                          <span>
                            <strong>
                              {t.amount > 0 ? `+$${t.amount}` : `-$${Math.abs(t.amount)}`}
                            </strong>{" "}
                            ({fmtShortDate(t.created_at)})
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="cl-wallet-note" style={{ margin: 0 }}>
                        No transactions yet.
                      </p>
                    )}
                  </div>
                </div>
                <p className="cl-wallet-note">
                  You receive $10 free daily (resets daily). Each interview uses $1.
                </p>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
