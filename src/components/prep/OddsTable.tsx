"use client";

import { useEffect, useState, type ReactNode } from "react";
import { EventTeamTable } from "@/components/event/EventTeamTable";
import type { TeamCol } from "@/lib/event/team-table";
import type { OddsInput } from "@/lib/prep/load-odds";
import { ALLIANCE_SIZE, winChance } from "@/lib/prep/predict";
import { simulateRanks, type RankOdds } from "@/lib/prep/simulate";

const play = ({ program, teams, matches, perTeam, spread, cut }: OddsInput) =>
  simulateRanks({ teams, matches, size: ALLIANCE_SIZE[program], perTeam, win: (red, blue) => winChance(program, red, blue, spread) ?? 0.5, cut, winPoints: 3 });

// Nothing is certain while matches are left, so don't round to 0 or 100.
const percent = (p: number) => (p > 0 && p < 1 ? Math.min(99, Math.max(1, Math.round(p * 100))) : p * 100);

/** Plays the matches in the browser, which costs no server time, then shows where each team finished. */
export function OddsTable({ odds, stat, waiting }: { odds: OddsInput; stat: string; waiting: ReactNode }) {
  const { teams, cut } = odds;
  // In an effect because the server renders this component too. The timer lets the page show first.
  const [results, setResults] = useState<RankOdds[] | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setResults(play(odds)));
    return () => clearTimeout(timer);
  }, [odds]);

  if (!results) return waiting;
  if (!results.length) return <p className="text-sm text-neutral-400">There isn&apos;t enough to go on for this event.</p>;

  const info = new Map(teams.map((t) => [t.team, t]));
  // After an update, a team can be gone from the list until the new results are in.
  const rows = results.flatMap((r) => {
    const t = info.get(r.team);
    return t ? [{ ...r, ...t }] : [];
  });
  const cols: TeamCol[] = [
    { key: "place", label: "#", kind: "number", digits: 0, asc: true, title: "Order of average finish" },
    { key: "team", label: "Team", kind: "team", asc: true },
    { key: "top", label: `Top ${cut} %`, kind: "number", digits: 0, max: 100, title: `Chance to finish in the top ${cut}` },
    { key: "first", label: "#1 %", kind: "number", digits: 0, max: 100, title: "Chance to finish first" },
    { key: "range", label: "Likely rank", kind: "text", title: "8 times out of 10, it finishes in this range" },
    { key: "average", label: "Average rank", kind: "number", digits: 1, asc: true },
    ...(teams.some((t) => t.rank !== null) ? [{ key: "rank", label: "Rank now", kind: "number", digits: 0, asc: true } as TeamCol] : []),
    { key: "epa", label: stat, kind: "number", digits: 1, tint: true },
  ];
  return (
    <EventTeamTable
      program={odds.program}
      cols={cols}
      initial="place"
      rows={rows.map((r, i) => ({
        team: r.team,
        name: r.name,
        v: {
          place: i + 1,
          top: percent(r.top),
          first: percent(r.first),
          range: r.best === r.worst ? String(r.best) : `${r.best}–${r.worst}`,
          average: r.average,
          rank: r.rank,
          epa: r.guessed ? null : r.epa,
        },
      }))}
    />
  );
}
