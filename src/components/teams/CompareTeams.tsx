"use client";

import { useState, type ReactNode } from "react";
import { HistoryChart } from "./HistoryChart";
import { SharedMatches } from "./SharedMatches";

/** The chart and the head to head follow the same list of teams, which changes without a new page. `children` go above the chart. */
export function CompareTeams({ program, season, seasonLabel, teams: initial, children }: { program: "frc" | "ftc"; season: number; seasonLabel: string; teams: number[]; children: ReactNode }) {
  const [teams, setTeams] = useState(initial);
  return (
    <>
      {/* Looks like Card, which can't be used here because its file has server-only code. */}
      <section className="space-y-4 rounded-xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
        {children}
        <HistoryChart program={program} season={season} seasonLabel={seasonLabel} teams={initial} syncUrl onTeams={setTeams} />
      </section>
      <SharedMatches program={program} teams={teams} />
    </>
  );
}
