import type { NEvent } from "../event/types.ts";

/** What the finish odds need to know about an event (see simulate.ts). */

/** Teams that captain a playoff alliance. FTC's count depends on the event's size. */
export function captains(program: "frc" | "ftc", teams: number): number {
  if (program === "frc") return Math.min(8, Math.max(1, Math.floor(teams / 3)));
  return teams <= 20 ? 4 : teams <= 40 ? 6 : 8;
}

/** Qualification matches each team usually plays, for events without a schedule yet. */
export function usualMatches(program: "frc" | "ftc", kind: string): number {
  if (program === "frc") return ["DE", "DC", "DD"].includes(kind) ? 12 : 10;
  return kind === "WC" ? 10 : kind === "PR" ? 8 : 5;
}

/**
 * Whether the qualification ranking is still open: the event isn't over, and it has matches left or
 * no schedule yet. `today` is a date such as "2026-12-24".
 */
export function hasOdds(ev: Pick<NEvent, "kind" | "end" | "teams" | "matches">, today: string): boolean {
  if (ev.kind.noMatches || !ev.teams.length || ev.end.slice(0, 10) < today) return false;
  if (ev.matches.some((m) => m.level === "playoff")) return false;
  return !ev.matches.length || ev.matches.some((m) => m.redScore === null || m.blueScore === null);
}
