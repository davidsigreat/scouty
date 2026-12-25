"use client";

import { useId, useState } from "react";
import { CompareLink } from "./CompareLink";
import { HistoryChart } from "./HistoryChart";

/** The season graph on a team page. Closed at first; the graph and its data load when it's first opened. */
export function HistoryCard({ program, team, season, seasonLabel }: { program: "frc" | "ftc"; team: number; season: number; seasonLabel: string }) {
  const [open, setOpen] = useState(false);
  // Once opened it stays in the page, so closing it keeps the stat and the teams being compared.
  const [opened, setOpened] = useState(false);
  const id = useId();
  return (
    <section className="rounded-xl border border-white/10 bg-white/[0.03] px-4 sm:px-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex-1 text-sm font-semibold uppercase tracking-wider text-neutral-400">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => {
              setOpen(!open);
              setOpened(true);
            }}
            className="flex w-full items-center gap-2 py-4 min-[360px]:whitespace-nowrap text-left uppercase tracking-normal sm:tracking-wider hover:text-neutral-200"
          >
            <svg aria-hidden width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 transition-transform ${open ? "rotate-90" : ""}`}>
              <path d="M4 2l4 4-4 4" />
            </svg>
            {program === "frc" ? "EPA" : "OPR"} through {seasonLabel}
          </button>
        </h2>
        <CompareLink program={program} team={team} season={season} />
      </div>
      <div id={id} hidden={!open} className="pb-4 sm:pb-5">
        {opened && <HistoryChart key={`${team}-${season}`} program={program} season={season} seasonLabel={seasonLabel} teams={[team]} />}
      </div>
    </section>
  );
}
