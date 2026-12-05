"use client";

import * as React from "react";

interface CompanyLogoProps {
  name: string;
  size?: "sm" | "lg";
}

export function CompanyLogo({ name, size = "lg" }: CompanyLogoProps) {
  const key = name.trim().toLowerCase();
  const frameCls =
    size === "lg"
      ? "inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border p-3"
      : "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border p-0.5";
  const lightSurface = "border-[#e5dfd3] bg-[#f7f5f0]";
  const darkSurface = "border-[#1a1917] bg-[#1a1917]";

  if (key === "google") {
    return (
      <span className={`${frameCls} ${lightSurface}`} aria-hidden="true">
        <svg viewBox="0 0 24 24" className="h-full w-full">
          <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3.01h3.88c2.27-2.09 3.58-5.17 3.58-8.84Z" />
          <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.28v3.11A12 12 0 0 0 12 24Z" />
          <path fill="#FBBC05" d="M5.28 14.27A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.27V6.62H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.11Z" />
          <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.11c.95-2.85 3.6-4.96 6.72-4.96Z" />
        </svg>
      </span>
    );
  }

  if (key === "amazon") {
    return (
      <span className={`${frameCls} ${lightSurface}`} aria-hidden="true">
        <svg viewBox="0 0 24 24" className="h-full w-full">
          <text x="12" y="14" textAnchor="middle" fontSize="14" fontWeight="800" fill="#1a1917" fontFamily="system-ui, sans-serif">
            a
          </text>
          <path d="M4.5 17.5c4.5 3.2 10.5 3.2 15 .2" fill="none" stroke="#FF9900" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M17.8 15.8l2.2 1.6-1.4 2.3" fill="none" stroke="#FF9900" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }

  if (key === "meta") {
    return (
      <span className={`${frameCls} ${lightSurface}`} aria-hidden="true">
        <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
          <path
            d="M4.2 15.5c-1.4-2.1-1.2-5.4.8-7.2 1.9-1.7 4.4-.6 6.9 3.4 2.5-4 5-5.1 6.9-3.4 2 1.8 2.2 5.1.8 7.2-1.3 2-3.7 2.2-5.6-.3L12 12.6l-2 2.6c-1.9 2.5-4.3 2.3-5.8.3Z"
            stroke="#0668E1"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    );
  }

  if (key === "microsoft") {
    return (
      <span className={`${frameCls} ${lightSurface}`} aria-hidden="true">
        <svg viewBox="0 0 24 24" className="h-full w-full">
          <rect x="2" y="2" width="9" height="9" fill="#F25022" />
          <rect x="13" y="2" width="9" height="9" fill="#7FBA00" />
          <rect x="2" y="13" width="9" height="9" fill="#00A4EF" />
          <rect x="13" y="13" width="9" height="9" fill="#FFB900" />
        </svg>
      </span>
    );
  }

  if (key === "apple") {
    return (
      <span className={`${frameCls} ${lightSurface}`} aria-hidden="true">
        <svg viewBox="0 0 24 24" className="h-full w-full" fill="#1a1917">
          <path d="M16.37 12.68c.02 2.34 2.05 3.12 2.08 3.13-.02.06-.32 1.12-1.07 2.21-.64.94-1.31 1.88-2.36 1.9-1.03.02-1.37-.61-2.55-.61-1.18 0-1.56.59-2.53.63-1.01.04-1.78-1.02-2.43-1.95-1.32-1.91-2.33-5.39-.97-7.74.67-1.17 1.88-1.91 3.19-1.93 1-.02 1.94.67 2.55.67.61 0 1.75-.83 2.96-.71.5.02 1.92.2 2.83 1.54-.07.05-1.69.99-1.7 2.86Zm-2.02-5.73c.54-.65.91-1.56.81-2.47-.78.03-1.73.52-2.29 1.17-.5.58-.94 1.5-.82 2.39.87.07 1.76-.44 2.3-1.09Z" />
        </svg>
      </span>
    );
  }

  if (key === "netflix") {
    return (
      <span className={`${frameCls} ${lightSurface}`} aria-hidden="true">
        <svg viewBox="0 0 24 24" className="h-full w-full">
          <path fill="#B20710" d="M6 2h3.6v20H6z" />
          <path fill="#B20710" d="M14.4 2H18v20h-3.6z" />
          <path fill="#E50914" d="M6 2h3.6l8.4 20h-3.6z" />
        </svg>
      </span>
    );
  }

  if (key === "uber") {
    return (
      <span className={`${frameCls} ${darkSurface}`} aria-hidden="true">
        <span className={size === "lg" ? "text-[13px] font-bold tracking-tight text-white" : "text-[7px] font-bold text-white"}>
          Uber
        </span>
      </span>
    );
  }

  if (key === "bloomberg") {
    return (
      <span className={`${frameCls} ${darkSurface}`} aria-hidden="true">
        <span className={size === "lg" ? "font-mono text-[18px] font-bold text-white" : "font-mono text-[9px] font-bold text-white"}>
          B
        </span>
      </span>
    );
  }

  if (key === "tiktok") {
    return (
      <span className={`${frameCls} ${lightSurface}`} aria-hidden="true">
        <svg viewBox="0 0 24 24" className="h-full w-full" fill="#1a1917">
          <path d="M16.6 5.82s.51.5 0 0A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6a2.6 2.6 0 0 1 2.6-2.6c.27 0 .53.04.78.12V9.66a5.7 5.7 0 0 0-.78-.05A5.7 5.7 0 0 0 4.16 15.3a5.7 5.7 0 0 0 5.7 5.7 5.7 5.7 0 0 0 5.7-5.7V9.01a7.34 7.34 0 0 0 4.28 1.37V7.3a4.28 4.28 0 0 1-3.24-1.48Z" />
        </svg>
      </span>
    );
  }

  if (key === "oracle") {
    return (
      <span className={`${frameCls} ${lightSurface}`} aria-hidden="true">
        <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
          <rect x="2.5" y="7" width="19" height="10" rx="5" stroke="#C74634" strokeWidth="3" />
        </svg>
      </span>
    );
  }

  if (key === "tcs") {
    return (
      <span className={`${frameCls} ${darkSurface}`} aria-hidden="true">
        <span className={size === "lg" ? "text-[13px] font-bold tracking-wider text-white" : "text-[7px] font-bold text-white"}>
          TCS
        </span>
      </span>
    );
  }

  if (key === "goldman sachs") {
    return (
      <span className={`${frameCls} border-[#1d3557] bg-[#1d3557]`} aria-hidden="true">
        <span className={size === "lg" ? "font-serif text-[15px] font-bold text-white" : "font-serif text-[8px] font-bold text-white"}>
          GS
        </span>
      </span>
    );
  }

  if (key === "adobe") {
    return (
      <span className={`${frameCls} border-[#EB1000] bg-[#EB1000]`} aria-hidden="true">
        <svg viewBox="0 0 24 24" className="h-full w-full" fill="#ffffff">
          <path d="M13.96 3H21v18L13.96 3ZM10.04 3H3v18L10.04 3ZM12 9.64 16.48 21h-2.9l-1.35-3.6H8.9L12 9.64Z" />
        </svg>
      </span>
    );
  }

  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <span
      className={`${frameCls} ${lightSurface} font-mono font-semibold text-[#1a1917] ${
        size === "lg" ? "text-[15px]" : "text-[8px]"
      }`}
      aria-hidden="true"
    >
      {initials || "CO"}
    </span>
  );
}
