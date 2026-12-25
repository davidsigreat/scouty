import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { after } from "next/server";
import { ftcLife, LIST_LIFE } from "@/lib/ftc-life";
import { ftcEvents, ftcRpFields, gql } from "@/lib/ftcscout";
import { currentSeasons, ftcSeasonTypeSuffix } from "@/lib/seasons";
import { isOfficialFtc } from "@/lib/teams/ftc-record";
import lastSeason from "./last-season.json";
import { rateSeason, type RatedMatch } from "./rate";
import { weekMatches, weekQuery, weeksOf, type Week } from "./weeks";

/**
 * This season's FTC EPA for every team, worked out here from FTCScout's scores (see rate.ts).
 * A season is about 40 weeks of events. Weeks that are over are saved one by one, so an update only
 * loads the latest ones.
 */

const DAY = 86_400_000;
/** Weeks that ended longer ago than this rarely change, so they're saved. */
const RECENT = 7 * DAY;

async function loadWeek(season: number, week: Week): Promise<RatedMatch[]> {
  const rp = await ftcRpFields(season);
  const data = await gql<Parameters<typeof weekMatches>[0]>(weekQuery(season, `${season}${ftcSeasonTypeSuffix(season)}`, rp, week), {}, [45_000]);
  return weekMatches(data, rp, isOfficialFtc);
}

async function savedWeek(season: number, week: Week): Promise<RatedMatch[]> {
  "use cache: remote";
  cacheTag(`ftc-epa:${season}`);
  const matches = await loadWeek(season, week);
  cacheLife(ftcLife([{ start: week.from, end: week.to, noResults: !matches.length }], true, Date.now()));
  return matches;
}

/** total, auto, teleop EPA, rank, then a rating for each bonus ranking point. An array because there are ~8,000 teams. */
export type FtcEpaRow = [number, number, number, number, ...number[]];
export type FtcEpa = { season: number; teams: Record<number, FtcEpaRow>; count: number };

async function cachedFtcEpa(season: number): Promise<FtcEpa> {
  "use cache: remote";
  cacheLife(LIST_LIFE);
  cacheTag(`ftc-epa:${season}`);
  const now = Date.now();
  const events = (await ftcEvents(season)).filter((e) => !e.remote && isOfficialFtc(e) && Date.parse(e.start) <= now);
  const matches: RatedMatch[] = [];
  for (const week of weeksOf(events)) {
    const recent = Date.parse(week.to) + RECENT > now;
    matches.push(...(await (recent ? loadWeek : savedWeek)(season, week)));
  }
  const leads: Record<string, number> = lastSeason.season === season - 1 ? lastSeason.leads : {};
  const { teams } = rateSeason(matches, (t) => leads[t]);
  const round = (v: number, digits: number) => Math.round(v * 10 ** digits) / 10 ** digits;
  const rows: FtcEpa["teams"] = {};
  [...teams]
    .sort(([, a], [, b]) => b.v[0] - a.v[0])
    .forEach(([team, { v }], i) => {
      const [total, auto, teleop, ...bonus] = v;
      rows[team] = [round(total, 2), round(auto, 2), round(teleop, 2), i + 1, ...bonus.map((b) => round(b, 3))];
    });
  return { season, teams: rows, count: teams.size };
}

const PATIENCE_MS = 8000;

/**
 * The current season's EPA. Null if FTCScout doesn't respond, or nothing is saved yet: the first load
 * takes about a minute, so it goes on after the page is sent and a later visit gets it.
 */
export async function ftcEpa(): Promise<FtcEpa | null> {
  const { ftc: season } = await currentSeasons();
  const loading = cachedFtcEpa(season).catch(() => null);
  const late = Symbol();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const first = await Promise.race([loading, new Promise<typeof late>((r) => (timer = setTimeout(r, PATIENCE_MS, late)))]);
  clearTimeout(timer);
  if (first !== late) return first;
  after(() => loading);
  return null;
}
