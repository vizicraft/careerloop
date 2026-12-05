"use client";

import * as React from "react";
import { GitBranch, MessageSquare, ShoppingBag, Table2 } from "lucide-react";

export function QuestionBrandMark({ questionId }: { questionId: string }) {
  if (questionId === "netflix") {
    return (
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#111111]"
        title="Netflix-style System Design"
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-label="Netflix">
          <path d="M5.5 2H9.3L14.8 17.5V2H18.5V22H14.8L9.2 6.5V22H5.5V2Z" fill="#E50914" />
        </svg>
      </span>
    );
  }

  if (questionId === "fe-react-performance") {
    return (
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-sky-400"
        title="React Frontend"
      >
        <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
          <circle cx="12" cy="12" r="2.1" fill="currentColor" />
          <ellipse cx="12" cy="12" rx="9.5" ry="3.8" stroke="currentColor" strokeWidth="1.4" />
          <ellipse
            cx="12"
            cy="12"
            rx="9.5"
            ry="3.8"
            transform="rotate(60 12 12)"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <ellipse
            cx="12"
            cy="12"
            rx="9.5"
            ry="3.8"
            transform="rotate(120 12 12)"
            stroke="currentColor"
            strokeWidth="1.4"
          />
        </svg>
      </span>
    );
  }

  if (questionId === "dsa-linked-list-cycle") {
    return (
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-white"
        title="Data Structures & Algorithms"
      >
        <GitBranch className="h-4.5 w-4.5 stroke-[1.75]" />
      </span>
    );
  }

  if (questionId === "sql-top-customers") {
    return (
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-emerald-400"
        title="SQL"
      >
        <Table2 className="h-4.5 w-4.5 stroke-[1.75]" />
      </span>
    );
  }

  if (questionId === "beh-teammate-disagreement") {
    return (
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-amber-300"
        title="Behavioral"
      >
        <MessageSquare className="h-4.5 w-4.5 stroke-[1.75]" />
      </span>
    );
  }

  return (
    <span
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-zinc-100"
      title="Product Management"
    >
      <ShoppingBag className="h-4.5 w-4.5 stroke-[1.75]" />
    </span>
  );
}
