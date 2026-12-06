"use client";

import * as React from "react";

interface WalletData {
  daily_free_credits: number;
  paid_credits: number;
  total_credits: number;
}

interface WalletTx {
  id: string;
  type: string;
  amount: number;
  status: string;
  created_at: string;
}

const PRESETS = [5, 10, 25, 50];

export function WalletPopupButton({
  className = "",
  labelOverride,
}: {
  className?: string;
  labelOverride?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [loaded, setLoaded] = React.useState(false);
  const [wallet, setWallet] = React.useState<WalletData>({
    daily_free_credits: 0,
    paid_credits: 0,
    total_credits: 0,
  });
  const [txs, setTxs] = React.useState<WalletTx[]>([]);
  const [fxRate, setFxRate] = React.useState(85);
  const [rechargeUrl, setRechargeUrl] = React.useState("https://www.careerloop.co.in/#wallet");
  const [amount, setAmount] = React.useState(10);
  const [code, setCode] = React.useState("");
  const [redeeming, setRedeeming] = React.useState(false);
  const [errMsg, setErrMsg] = React.useState("");
  const [okMsg, setOkMsg] = React.useState("");

  const loadWallet = React.useCallback(async () => {
    try {
      const res = await fetch("/api/wallet", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        authenticated?: boolean;
        wallet?: WalletData | null;
        transactions?: WalletTx[];
        usdToInrRate?: number;
        rechargeUrl?: string;
      };
      if (data.authenticated && data.wallet) {
        setWallet(data.wallet);
        setTxs(data.transactions ?? []);
        if (data.usdToInrRate) setFxRate(Number(data.usdToInrRate));
        if (data.rechargeUrl) setRechargeUrl(data.rechargeUrl);
        setLoaded(true);
      }
    } catch {
      /* ignore */
    }
  }, []);

  React.useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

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
        wallet?: WalletData;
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

  const inrPreview = (Math.max(1, amount || 0) * fxRate).toFixed(2);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          void loadWallet();
        }}
        title={loaded ? `$${wallet.total_credits} balance ($${wallet.daily_free_credits} daily + $${wallet.paid_credits} paid)` : "Open wallet"}
        className={
          className ||
          "inline-flex items-center gap-2 rounded-full border border-[#0e7a90]/35 bg-[#0e7a90]/10 px-3 py-1.5 text-[13px] font-medium text-[#163248] transition hover:bg-[#0e7a90]/20"
        }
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
          {labelOverride ?? (
            <>
              Wallet · <strong>${loaded ? wallet.total_credits : "—"}</strong>
            </>
          )}
        </span>
        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#0e7a90] text-[12px] leading-none text-white">
          +
        </span>
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#070d12]/70 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="interview-wallet-title"
            className="max-h-[90dvh] w-full max-w-[460px] overflow-y-auto rounded-2xl bg-white p-6 text-[#163248] shadow-2xl"
          >
            <div className="mb-3.5 flex items-center justify-between gap-3">
              <h2 id="interview-wallet-title" className="text-xl font-medium">
                CareerLoop Wallet
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#163248]/15 text-base hover:bg-slate-100"
              >
                ×
              </button>
            </div>

            <div className="mb-4 grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-[#163248]/10 bg-[#f2f7fa] p-2.5">
                <span className="block text-[11px] text-[#163248]/70">Total</span>
                <strong className="text-lg font-medium">${wallet.total_credits}</strong>
              </div>
              <div className="rounded-xl border border-[#163248]/10 bg-[#f2f7fa] p-2.5">
                <span className="block text-[11px] text-[#163248]/70">Daily Free</span>
                <strong className="text-lg font-medium">${wallet.daily_free_credits}</strong>
              </div>
              <div className="rounded-xl border border-[#163248]/10 bg-[#f2f7fa] p-2.5">
                <span className="block text-[11px] text-[#163248]/70">Paid</span>
                <strong className="text-lg font-medium">${wallet.paid_credits}</strong>
              </div>
            </div>

            <div className="mb-3 grid grid-cols-4 gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setAmount(p)}
                  className={
                    amount === p
                      ? "rounded-lg border border-[#0e7a90] bg-[#0e7a90]/10 py-2 text-[13px] font-medium text-[#0e7a90]"
                      : "rounded-lg border border-[#163248]/20 bg-white py-2 text-[13px] font-medium text-[#163248]"
                  }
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
              onChange={(e) => setAmount(Math.max(1, Math.min(1000, Math.floor(Number(e.target.value) || 1))))}
              aria-label="Recharge amount in USD"
              className="mb-3 w-full rounded-lg border border-[#163248]/20 px-3 py-2.5 text-sm"
            />

            <a
              href={rechargeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full rounded-full bg-[#0e7a90] px-4 py-3 text-center text-sm font-medium text-white transition hover:bg-[#0b6679]"
            >
              Recharge ${amount} via PayU
            </a>
            <p className="mt-1.5 text-center text-xs text-[#163248]/70">
              PayU checkout converts ${amount} USD → ₹{inrPreview} INR (₹{fxRate}/USD)
            </p>

            <div className="mt-3 flex gap-2 border-t border-[#163248]/10 pt-3">
              <input
                type="text"
                maxLength={40}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Gift / redeem code (e.g. CL-XXXX)"
                className="w-full rounded-lg border border-[#163248]/20 px-3 py-2 text-sm uppercase"
              />
              <button
                type="button"
                disabled={redeeming}
                onClick={() => void handleRedeem()}
                className="rounded-lg border border-[#163248]/20 bg-[#f2f7fa] px-4 text-xs font-medium text-[#163248] hover:border-[#0e7a90] hover:text-[#0e7a90] disabled:opacity-60"
              >
                {redeeming ? "Redeeming..." : "Redeem"}
              </button>
            </div>

            {errMsg ? <p className="mt-2.5 text-xs text-[#9e3434]">{errMsg}</p> : null}
            {okMsg ? <p className="mt-2.5 text-xs text-[#286b44]">{okMsg}</p> : null}

            <div className="mt-3.5 border-t border-[#163248]/10 pt-3">
              <p className="mb-2 text-xs font-medium text-[#163248]/70">Recent wallet activity</p>
              <div className="flex max-h-36 flex-col gap-1.5 overflow-y-auto">
                {txs.length ? (
                  txs.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-lg border border-[#163248]/10 bg-[#f7fafc] px-2.5 py-1.5 text-xs"
                    >
                      <span>
                        {t.type} · {t.status}
                      </span>
                      <span>
                        <strong>{t.amount > 0 ? `+$${t.amount}` : `-$${Math.abs(t.amount)}`}</strong>
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[#163248]/65">No transactions yet.</p>
                )}
              </div>
            </div>

            <p className="mt-3 text-xs text-[#163248]/70">
              You receive $10 free daily (resets daily). Each interview uses $1.
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}
