import "server-only";
import { currentSeasons, ftcSeasonLabel } from "@/lib/seasons";
import { sbRecentMatches, sbScoreSpread } from "@/lib/statbotics";
import { tbaTeam } from "@/lib/tba";
import { frcCurrentStats, frcLatestSeason } from "@/lib/teams/frc";
import { ftcSeasonSummary } from "@/lib/teams/ftc-record";
import { wltText } from "@/lib/teams/record";
import { NO_STATS, type PrepTeam } from "./predict";

/** The season match prep uses, and FRC's spread of scores (see winChance). */
export type PrepSeason = { label: string; spread: number | null };

export async function prepSeason(program: "frc" | "ftc"): Promise<PrepSeason> {
  if (program === "ftc") return { label: ftcSeasonLabel((await currentSeasons()).ftc), spread: null };
  const year = await frcLatestSeason();
  return { label: String(year), spread: await sbScoreSpread(year) };
}

/** A team's season so far. Null if there's no such team; throws if the source doesn't respond. */
export async function prepTeam(program: "frc" | "ftc", team: number): Promise<PrepTeam | null> {
  if (program === "ftc") {
    const s = await ftcSeasonSummary(team, (await currentSeasons()).ftc);
    if (!s) return null;
    const v = s.best ? { total: s.best.npopr, auto: s.best.auto, teleop: s.best.teleop, endgame: null } : NO_STATS;
    return { team, name: s.name, record: s.record && wltText(s.record), v, recent: s.recent };
  }
  const { year, teams } = await frcCurrentStats();
  const row = teams[team];
  const [info, recent] = await Promise.all([tbaTeam(team).catch(() => undefined), row ? sbRecentMatches(team, year) : []]);
  if (info === null && !row) return null;
  return {
    team,
    name: info?.nickname ?? "",
    record: row ? wltText({ wins: row[4], losses: row[5], ties: row[6] }) : null,
    v: row ? { total: row[0], auto: row[1], teleop: row[2], endgame: row[3] } : NO_STATS,
    recent,
  };
}
