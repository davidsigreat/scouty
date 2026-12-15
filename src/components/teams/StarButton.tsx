"use client";

import { useState } from "react";
import { MAX_STARRED, sameTeam, toggleStar, useStarred, type Starred } from "@/lib/my-teams";

export function Star({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
      <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z" />
    </svg>
  );
}

/** Adds a team to My Teams on the home page. */
export function StarButton({ program, number }: Starred) {
  const starred = useStarred();
  const [full, setFull] = useState(false);
  const on = starred?.some((t) => sameTeam(t, { program, number })) ?? false;
  return (
    <div className="shrink-0 text-right">
      <button
        type="button"
        aria-pressed={on}
        aria-label={on ? "Remove from My Teams" : "Add to My Teams"}
        title={on ? "Remove from My Teams" : "Show this team on your home page"}
        onClick={() => setFull(!toggleStar({ program, number }))}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-sm ${
          on ? "border-amber-400/40 bg-amber-400/15 text-amber-200" : "border-white/15 bg-white/5 text-neutral-300 hover:bg-white/10"
        }`}
      >
        <Star filled={on} />
        <span className="hidden sm:inline">{on ? "In My Teams" : "Add to My Teams"}</span>
      </button>
      {full && (
        <p role="status" className="mt-1 max-w-40 text-xs text-amber-200">
          My Teams holds up to {MAX_STARRED}. Remove one first.
        </p>
      )}
    </div>
  );
}
