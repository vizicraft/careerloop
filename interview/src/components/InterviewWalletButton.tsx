"use client";

import * as React from "react";
import { createPortal } from "react-dom";

interface WalletState {
  total_credits: number;
  daily_free_credits: number;
  paid_credits: number;
}

export function InterviewWalletButton() {
  const [open, setOpen] = React.useState(false);
  const [wallet, setWallet] = React.useState<WalletState | null>(null);
  const [rechargeUrl, setRechargeUrl] = React.useState("https://www.careerloop.co.in/account#wallet");

  React.useEffect(() => {
    let cancelled = false;
    void fetch("/api/wallet", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            authenticated?: boolean;
            wallet?: WalletState | null;
            rechargeUrl?: string;
          } | null,
        ) => {
          if (cancelled || !data?.authenticated || !data.wallet) return;
          setWallet(data.wallet);
          if (data.rechargeUrl) setRechargeUrl(data.rechargeUrl);
        },
      )
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!wallet) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13.5px] font-medium text-[#1a1917] transition-colors duration-150 hover:bg-[#efeae0]"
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
        <span>${wallet.total_credits}</span>
      </button>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              className="fixed inset-0 z-50 grid place-items-center bg-[#070d12]/65 p-4 backdrop-blur-xs"
              onClick={(e) => {
                if (e.target === e.currentTarget) setOpen(false);
              }}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="iv-wallet-title"
                className="w-full max-w-sm rounded-2xl bg-white p-6 text-[#1a1917] shadow-2xl"
              >
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2 id="iv-wallet-title" className="text-lg font-semibold">
                    CareerLoop Wallet
                  </h2>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#e5dfd3] text-base hover:bg-[#f7f5f0]"
                  >
                    ×
                  </button>
                </div>

                <div className="mb-4 grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl border border-[#e5dfd3] bg-[#f7f5f0] p-2.5">
                    <span className="block text-[11px] text-[#57534e]">Total</span>
                    <strong className="text-lg font-semibold">${wallet.total_credits}</strong>
                  </div>
                  <div className="rounded-xl border border-[#e5dfd3] bg-[#f7f5f0] p-2.5">
                    <span className="block text-[11px] text-[#57534e]">Daily Free</span>
                    <strong className="text-lg font-semibold">${wallet.daily_free_credits}</strong>
                  </div>
                  <div className="rounded-xl border border-[#e5dfd3] bg-[#f7f5f0] p-2.5">
                    <span className="block text-[11px] text-[#57534e]">Paid</span>
                    <strong className="text-lg font-semibold">${wallet.paid_credits}</strong>
                  </div>
                </div>

                <a
                  href={rechargeUrl}
                  className="block w-full rounded-lg bg-[#b84a27] px-4 py-2.5 text-center text-sm font-medium text-white transition hover:bg-[#9f3d1e]"
                >
                  Recharge on CareerLoop
                </a>

                <p className="mt-3 text-xs text-[#57534e]">
                  You receive $10 free daily. Each interview uses $1.
                </p>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
