"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export function Live3DCodeIcon({ className }: { className?: string }) {
  const uid = React.useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={cn("h-9 w-9 animate-float-3d drop-shadow-[0_6px_12px_rgba(37,99,235,0.28)]", className)}
    >
      <defs>
        <linearGradient id={`code-bg-${uid}`} x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="50%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#4338ca" />
        </linearGradient>
        <linearGradient id={`code-rim-${uid}`} x1="8" y1="6" x2="40" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="rgba(255,255,255,0.75)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.08)" />
        </linearGradient>
      </defs>
      {/* 3D bottom extrusion */}
      <rect x="6" y="10" width="36" height="34" rx="10" fill="#1e3a8a" opacity="0.55" />
      {/* Main glossy 3D face */}
      <rect
        x="6"
        y="6"
        width="36"
        height="34"
        rx="10"
        fill={`url(#code-bg-${uid})`}
        stroke={`url(#code-rim-${uid})`}
        strokeWidth="1.5"
      />
      {/* Top specular highlight */}
      <path d="M12 9.5H36" stroke="rgba(255,255,255,0.55)" strokeWidth="2" strokeLinecap="round" />
      {/* Code brackets */}
      <path
        d="M19 18L13.5 23L19 28M29 18L34.5 23L29 28M25.5 16L22.5 30"
        stroke="#ffffff"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Live3DBotIcon({ className }: { className?: string }) {
  const uid = React.useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={cn("h-9 w-9 animate-float-3d-reverse drop-shadow-[0_6px_14px_rgba(79,70,229,0.28)]", className)}
    >
      <defs>
        <linearGradient id={`bot-shell-${uid}`} x1="8" y1="10" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#818cf8" />
          <stop offset="55%" stopColor="#4f46e5" />
          <stop offset="100%" stopColor="#312e81" />
        </linearGradient>
        <linearGradient id={`bot-visor-${uid}`} x1="14" y1="20" x2="34" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
      </defs>
      {/* Floating antenna */}
      <line x1="24" y1="12" x2="24" y2="7" stroke="#6366f1" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="24" cy="5.5" r="3" fill="#38bdf8" className="animate-pulse" />
      {/* 3D depth base */}
      <rect x="8" y="15" width="32" height="27" rx="11" fill="#1e1b4b" opacity="0.55" />
      {/* Glossy head */}
      <rect
        x="8"
        y="12"
        width="32"
        height="27"
        rx="11"
        fill={`url(#bot-shell-${uid})`}
        stroke="rgba(255,255,255,0.55)"
        strokeWidth="1.4"
      />
      {/* Visor */}
      <rect x="13" y="19" width="22" height="12" rx="6" fill={`url(#bot-visor-${uid})`} />
      {/* Glowing eyes */}
      <circle cx="19.5" cy="25" r="2.2" fill="#38bdf8" />
      <circle cx="28.5" cy="25" r="2.2" fill="#38bdf8" />
      <circle cx="18.8" cy="24.3" r="0.7" fill="#ffffff" />
      <circle cx="27.8" cy="24.3" r="0.7" fill="#ffffff" />
    </svg>
  );
}

export function Live3DEvidenceIcon({ className }: { className?: string }) {
  const uid = React.useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={cn("h-9 w-9 animate-float-3d drop-shadow-[0_6px_14px_rgba(5,150,105,0.28)]", className)}
    >
      <defs>
        <linearGradient id={`ev-bg-${uid}`} x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="55%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
      </defs>
      {/* 3D shadow layer */}
      <path
        d="M24 8L39 14V25C39 34 32.5 40.5 24 44C15.5 40.5 9 34 9 25V14L24 8Z"
        fill="#064e3b"
        opacity="0.45"
      />
      {/* Main 3D shield */}
      <path
        d="M24 5L39 11V22C39 31 32.5 37.5 24 41C15.5 37.5 9 31 9 22V11L24 5Z"
        fill={`url(#ev-bg-${uid})`}
        stroke="rgba(255,255,255,0.65)"
        strokeWidth="1.5"
      />
      {/* Checkmark */}
      <path
        d="M17.5 23.5L22 28L31 18.5"
        stroke="#ffffff"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Floating sparkle */}
      <circle cx="38" cy="9" r="2.2" fill="#fde047" className="animate-ping" />
      <circle cx="38" cy="9" r="1.8" fill="#fef08a" />
    </svg>
  );
}

export function Live3DPeerIcon({ className }: { className?: string }) {
  const uid = React.useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={cn("h-10 w-10 animate-float-3d-reverse drop-shadow-[0_6px_12px_rgba(14,165,233,0.22)]", className)}
    >
      <defs>
        <linearGradient id={`p1-${uid}`} x1="6" y1="8" x2="26" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
        <linearGradient id={`p2-${uid}`} x1="22" y1="12" x2="42" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a78bfa" />
          <stop offset="100%" stopColor="#6d28d9" />
        </linearGradient>
      </defs>
      {/* Left 3D sphere/avatar */}
      <circle cx="17" cy="18" r="7" fill={`url(#p1-${uid})`} stroke="rgba(255,255,255,0.6)" strokeWidth="1.3" />
      <path d="M7 36C7 30.5 11.5 27 17 27C22.5 27 27 30.5 27 36" fill={`url(#p1-${uid})`} opacity="0.9" />
      {/* Right 3D sphere/avatar */}
      <circle cx="32" cy="20" r="6.5" fill={`url(#p2-${uid})`} stroke="rgba(255,255,255,0.6)" strokeWidth="1.3" />
      <path d="M23 37C23 32 27 28.5 32 28.5C37 28.5 41 32 41 37" fill={`url(#p2-${uid})`} opacity="0.92" />
      {/* Live connection arc */}
      <path
        d="M21 10C24.5 7.5 28.5 8 31.5 11"
        stroke="#38bdf8"
        strokeWidth="2.2"
        strokeLinecap="round"
        className="animate-pulse"
      />
    </svg>
  );
}

export function Live3DSparkIcon({ className }: { className?: string }) {
  const uid = React.useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={cn("h-10 w-10 animate-float-3d drop-shadow-[0_6px_14px_rgba(245,158,11,0.3)]", className)}
    >
      <defs>
        <linearGradient id={`sp-${uid}`} x1="10" y1="4" x2="38" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fbbf24" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#ea580c" />
        </linearGradient>
      </defs>
      <rect x="8" y="9" width="32" height="32" rx="10" fill="#9a3412" opacity="0.4" />
      <rect
        x="8"
        y="6"
        width="32"
        height="32"
        rx="10"
        fill={`url(#sp-${uid})`}
        stroke="rgba(255,255,255,0.65)"
        strokeWidth="1.5"
      />
      <path
        d="M25.5 12L17 24H23.5L22 32L31 20H24.5L25.5 12Z"
        fill="#ffffff"
        stroke="#ffffff"
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </svg>
  );
}
