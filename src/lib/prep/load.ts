import "server-only";
import { currentSeasons, ftcSeasonLabel } from "@/lib/seasons";
import { sbRecentMatches, sbScoreSpread } from "@/lib/statbotics";
import { ftcTeam } from "@/lib/ftc-first";
import { ftcAllTeams, ftcTeamBasic } from "@/lib/ftcscout";
import { frcTeam } from "@/lib/frc-first";
import { tbaSearchIndex } from "@/lib/tba";
import { frcCurrentStats, frcLatestSeason } from "@/lib/teams/frc";
import { ftcEpa } from "@/lib/ftc-epa/season";
import { ftcSeasonSummary } from "@/lib/teams/ftc-record";
import { wltText } from "@/lib/teams/record";
import { NO_STATS, type PrepTeam } from "./predict";
import { suggestTeams, type Suggestion } from "./suggest";

/** The season match prediction uses, and FRC's spread of scores (see winChance). */
export type PrepSeason = { label: string; spread: number | null };

export async function prepSeason(program: "frc" | "ftc"): Promise<PrepSeason> {
  if (program === "ftc") return { label: ftcSeasonLabel((await currentSeasons()).ftc), spread: null };
  const year = await frcLatestSeason();
  return { label: String(year), spread: await sbScoreSpread(year) };
}

/** A team's season so far. Null if there's no such team; throws if the source doesn't respond. */
export async function prepTeam(program: "frc" | "ftc", team: number): Promise<PrepTeam | null> {
  if (program === "ftc") {
    const { ftc } = await currentSeasons();
    const info = (await ftcTeamBasic(team).catch(() => null)) ?? (await ftcTeam(team, ftc));
    if (!info) return null;
    const [s, epa] = await Promise.all([ftcSeasonSummary(team, ftc), ftcEpa()]);
    if (!epa) throw new Error("FTC EPA isn't ready yet, try again in a minute");
    const e = epa.teams[team];
    const v = e ? { total: e[0], auto: e[1], teleop: e[2], endgame: null } : NO_STATS;
    return { team, name: info.name, record: s.record && wltText(s.record), v, recent: s.recent };
  }
  const { year, teams } = await frcCurrentStats();
  const row = teams[team];
  const [info, recent] = await Promise.all([frcTeam(team).catch(() => undefined), row ? sbRecentMatches(team, year) : []]);
  if (info === null && !row) return null;
  return {
    team,
    name: info?.nickname ?? "",
    record: row ? wltText({ wins: row[4], losses: row[5], ties: row[6] }) : null,
    v: row ? { total: row[0], auto: row[1], teleop: row[2], endgame: row[3] } : NO_STATS,
    recent,
  };
}

/** Teams whose number starts with `prefix`. In FRC, this season's strongest come first. */
export async function suggest(program: "frc" | "ftc", prefix: string): Promise<Suggestion[]> {
  if (program === "ftc") return suggestTeams((await ftcAllTeams()).map((t) => ({ team: t.number, name: t.name })), prefix);
  // Strength only sets the order, so don't hold the list up when Statbotics is slow or down.
  const late = new Promise<null>((done) => setTimeout(done, 5000, null));
  const [index, stats] = await Promise.all([tbaSearchIndex(), Promise.race([frcCurrentStats().catch(() => null), late])]);
  const teams = index.teams.map((t) => ({ team: Number(t.key.slice(3)), name: t.nickname ?? "" }));
  return suggestTeams(teams, prefix, (n) => stats?.teams[n]?.[0] ?? null);
}
