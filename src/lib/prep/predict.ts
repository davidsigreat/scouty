import type { TeamId } from "@/lib/team-id";

/** Match prediction: how two alliances compare, from each team's season stats (shared by server and browser). */

export type PrepKey = "total" | "auto" | "teleop" | "endgame";
export type PrepStats = Record<PrepKey, number | null>;
export type RecentMatch = { us: number; them: number; result: "W" | "L" | "T" };
export type PrepTeam = {
  team: TeamId;
  name: string;
  /** Season W-L-T; null if it hasn't played. */
  record: string | null;
  v: PrepStats;
  /** Latest matches, newest first. */
  recent: RecentMatch[];
};

export const ALLIANCE_SIZE = { frc: 3, ftc: 2 } as const;

export const NO_STATS: PrepStats = { total: null, auto: null, teleop: null, endgame: null };

/** The alliance's sum of one stat, or null unless every team has it. */
export function allianceSum(teams: Pick<PrepTeam, "v">[], key: PrepKey): number | null {
  if (!teams.length || teams.some((t) => t.v[key] === null)) return null;
  return teams.reduce((n, t) => n + t.v[key]!, 0);
}

/**
 * How quickly a lead in expected points turns into a likely win, relative to a typical score.
 * Measured for FTC on 160 in-person events of 2024-25, using each team's best npOPR from earlier
 * events, then checked on 2,700 matches of 2025-26 and 2026-27: it picked the winner in 73% of both.
 */
const FTC_STEEPNESS = 2.5;

/** Upsets happen, so never claim certainty. */
const clamp = (p: number) => Math.min(0.99, Math.max(0.01, p));

/**
 * Red's chance to win, from both alliances' expected points. FRC uses Statbotics' own formula, where
 * `spread` is the standard deviation of the season's alliance scores.
 */
export function winChance(program: "frc" | "ftc", red: number | null, blue: number | null, spread: number | null): number | null {
  if (red === null || blue === null) return null;
  const lead = red - blue;
  if (program === "frc") return spread && spread > 0 ? clamp(1 / (1 + 10 ** ((-5 / 8) * (lead / spread)))) : null;
  return clamp(1 / (1 + Math.exp((-FTC_STEEPNESS * lead) / Math.max(10, (red + blue) / 2))));
}

/** "4414,254B,x" -> [4414, "254B"], at most one alliance and without repeats. */
export function parseAlliance(text: string | null | undefined, size: number): TeamId[] {
  const ids = (text ?? "")
    .toUpperCase()
    .split(",")
    .filter((s) => /^[1-9]\d{0,5}[B-Z]?$/.test(s))
    .map((s): TeamId => (/^\d+$/.test(s) ? Number(s) : s));
  return [...new Set(ids)].slice(0, size);
}
