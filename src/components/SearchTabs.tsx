"use client";

import { useState, type ReactNode } from "react";
import { HitList, useHitList, type HitListState } from "@/components/HitList";
import type { HitPage, SearchList } from "@/lib/search/types";

export type SearchView = "teams" | "events";

const EMPTY: HitPage = { hits: [], next: null };

/**
 * Teams / Events buttons and the search results. Both views start loaded, so switching is instant;
 * the choice is kept in the URL (?show=) for reloads and shared links. Lists load more on scroll.
 * Give it a key per search so a new search starts fresh.
 */
export function SearchTabs({
  q,
  initial,
  pages,
  errors,
}: {
  q: string;
  initial: SearchView;
  /** First page of each list; null if it failed, with the message to show in `errors`. */
  pages: Record<SearchList, HitPage | null>;
  errors: Partial<Record<SearchList, ReactNode>>;
}) {
  const [view, setView] = useState(initial);
  const frcTeams = useHitList("frc-teams", q, pages["frc-teams"] ?? EMPTY);
  const ftcTeams = useHitList("ftc-teams", q, pages["ftc-teams"] ?? EMPTY);
  const frcEvents = useHitList("frc-events", q, pages["frc-events"] ?? EMPTY);
  const ftcEvents = useHitList("ftc-events", q, pages["ftc-events"] ?? EMPTY);

  const show = (next: SearchView) => {
    setView(next);
    const params = new URLSearchParams(window.location.search);
    params.set("show", next);
    window.history.replaceState(null, "", `?${params}`);
  };
  // "+" while there may be more to load, and no number until something is found.
  const count = (a: HitListState, b: HitListState) => {
    const found = a.hits.length + b.hits.length;
    const more = a.next !== null || b.next !== null;
    return found || !more ? `${found}${more ? "+" : ""}` : "…";
  };
  const counts = { teams: count(frcTeams, ftcTeams), events: count(frcEvents, ftcEvents) };

  const column = (title: string, id: SearchList, list: HitListState, endNote?: string) => (
    <section className="rounded-xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-neutral-400">{title}</h2>
      {errors[id] ?? <HitList list={list} endNote={endNote} />}
    </section>
  );
  const grid = "grid items-start gap-4 *:min-w-0 md:grid-cols-2";

  return (
    <div className="space-y-4">
      <div className="flex gap-2" role="group" aria-label="Show">
        {(["teams", "events"] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => show(v)}
            className={`fill-phone rounded-md px-4 py-2 text-sm font-medium ${
              view === v ? "bg-sky-500/20 text-sky-200" : "bg-white/5 text-neutral-300 hover:bg-white/10"
            }`}
          >
            {v === "teams" ? "Teams" : "Events"} <span className="ml-1 tabular-nums opacity-70">{counts[v]}</span>
          </button>
        ))}
      </div>
      {view === "teams" ? (
        <div className={grid}>
          {column("FRC teams", "frc-teams", frcTeams)}
          {column("FTC teams", "ftc-teams", ftcTeams)}
        </div>
      ) : (
        <div className={grid}>
          {column("FRC events", "frc-events", frcEvents)}
          {column("FTC events", "ftc-events", ftcEvents, "FTC results go back to 2019–20.")}
        </div>
      )}
    </div>
  );
}
