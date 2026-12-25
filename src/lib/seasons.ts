import { cacheLife } from "next/cache";

/** FTC seasons start in September and are named by their start year (2026 = 2026–27). */
export function ftcSeasonFor(date: Date): number {
  return date.getUTCMonth() >= 8 ? date.getUTCFullYear() : date.getUTCFullYear() - 1;
}

/** FRC seasons follow the calendar year (kickoff in early January). */
export function frcSeasonFor(date: Date): number {
  return date.getUTCFullYear();
}

export async function currentSeasons() {
  // In memory, not remote: working it out is quicker than looking it up, and every page needs it.
  "use cache";
  cacheLife("hours");
  const now = new Date();
  return { frc: frcSeasonFor(now), ftc: ftcSeasonFor(now), today: now.toISOString().slice(0, 10) };
}

export const FTC_FIRST_SEASON = 2019; // earliest season FTCScout has match data for
export const FRC_FIRST_SEASON = 1992;

export function ftcSeasonLabel(season: number): string {
  return `${season}–${String(season + 1).slice(2)}`;
}

/** FTCScout's name for an alliance's scores in a season. Unlike the types around it, it has no "Trad" in it. */
export const ftcAllianceScoreType = (season: number): string => `MatchScores${season}Alliance`;

/** FTCScout splits 2020 and 2021 into traditional and remote events; we show traditional ones. */
export function ftcSeasonTypeSuffix(season: number): string {
  return season === 2020 || season === 2021 ? "Trad" : "";
}
