"use client";

import { useState, type ReactNode } from "react";

export type SearchView = "teams" | "events";

/**
 * Teams / Events buttons above the search results. Both views are already loaded, so switching is
 * instant; the choice is kept in the URL (?show=) for reloads and shared links.
 * Give it a key per search so a new search starts on its own best view.
 */
export function SearchTabs({
  initial,
  counts,
  teams,
  events,
}: {
  initial: SearchView;
  counts: Record<SearchView, string>;
  teams: ReactNode;
  events: ReactNode;
}) {
  const [view, setView] = useState(initial);
  const show = (next: SearchView) => {
    setView(next);
    const params = new URLSearchParams(window.location.search);
    params.set("show", next);
    window.history.replaceState(null, "", `?${params}`);
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2" role="group" aria-label="Show">
        {(["teams", "events"] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => show(v)}
            className={`rounded-md px-4 py-2 text-sm font-medium ${
              view === v ? "bg-sky-500/20 text-sky-200" : "bg-white/5 text-neutral-300 hover:bg-white/10"
            }`}
          >
            {v === "teams" ? "Teams" : "Events"} <span className="ml-1 tabular-nums opacity-70">{counts[v]}</span>
          </button>
        ))}
      </div>
      <div hidden={view !== "teams"}>{teams}</div>
      <div hidden={view !== "events"}>{events}</div>
    </div>
  );
}
