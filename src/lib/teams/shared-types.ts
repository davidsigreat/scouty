import type { MatchRow } from "@/components/MatchTable";

/** An event where two teams were in the same match at least once. */
export type SharedEvent = { name: string; season: number; seasonLabel: string; href: string; start: string; matches: MatchRow[] };

/** Every match two teams have been in together, newest event first. */
export type SharedHistory = { names: Record<number, string>; events: SharedEvent[] };

export type Tally = { /** Matches against each other, by who won. */ a: number; b: number; ties: number; /** On the same alliance. */ with: { wins: number; losses: number; ties: number } };

export const together = (m: Pick<MatchRow, "red" | "blue">, a: number, b: number): boolean => m.red.includes(a) === m.red.includes(b);

/** Counts the matches that have scores. */
export function tally(matches: Pick<MatchRow, "red" | "blue" | "redScore" | "blueScore">[], a: number, b: number): Tally {
  const t: Tally = { a: 0, b: 0, ties: 0, with: { wins: 0, losses: 0, ties: 0 } };
  for (const m of matches) {
    if (m.redScore === null || m.blueScore === null) continue;
    const diff = (m.redScore - m.blueScore) * (m.red.includes(a) ? 1 : -1);
    if (together(m, a, b)) t.with[diff > 0 ? "wins" : diff < 0 ? "losses" : "ties"]++;
    else t[diff > 0 ? "a" : diff < 0 ? "b" : "ties"]++;
  }
  return t;
}
