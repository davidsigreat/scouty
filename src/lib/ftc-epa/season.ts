import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { after } from "next/server";
import { ftcEvents } from "@/lib/ftc-first";
import { ftcLife, LIST_LIFE, MEMORY_LIFE, seasonLife } from "@/lib/ftc-life";
import { ftcRpFields, gql } from "@/lib/ftcscout";
import { currentSeasons, ftcSeasonFor, ftcSeasonTypeSuffix } from "@/lib/seasons";
import { isOfficialFtc, isScrimmage } from "@/lib/teams/ftc-record";
import lastSeason from "./last-season.json";
import { rateSeason, type RatedMatch } from "./rate";
import { addTally, places, weekMatches, weekQuery, weeksOf, weekTallies, type Tally, type Week, type WeekData } from "./weeks";

/**
 * Every FTC team's season in one table: best OPRs and world ranks, records, latest scores and, for
 * the current season, EPA (worked out here, see rate.ts). It's read from FTCScout a week of events
 * at a time, about 40 requests for a whole season, instead of one or more for every team looked at.
 * Weeks that are over are saved one by one, so an update only loads the latest ones.
 */

const DAY = 86_400_000;
/** Weeks that ended longer ago than this rarely change, so they're saved. */
const RECENT = 7 * DAY;

/** `matches`: red teams, blue teams, red parts, blue parts, all in one array to save space. */
type WeekResult = { matches: number[][]; tallies: Record<number, Tally> };

async function loadWeek(season: number, week: Week, rate: boolean): Promise<WeekResult> {
  const rp = rate ? await ftcRpFields(season) : [];
  const data = await gql<WeekData>(weekQuery(season, `${season}${ftcSeasonTypeSuffix(season)}`, rp, week), {}, [45_000]);
  return {
    matches: rate ? weekMatches(data, rp, isOfficialFtc).map((m) => [...m.red, ...m.blue, ...m.redParts, ...m.blueParts]) : [],
    tallies: weekTallies(data, (e) => (isOfficialFtc(e) ? "official" : isScrimmage(e) ? "scrimmage" : null)),
  };
}

const unpack = (m: number[]): RatedMatch => {
  const parts = (m.length - 4) / 2;
  return { red: m.slice(0, 2), blue: m.slice(2, 4), redParts: m.slice(4, 4 + parts), blueParts: m.slice(4 + parts) };
};

/** As text, which is much quicker to save and read than thousands of small arrays. */
async function savedWeek(season: number, week: Week, rate: boolean): Promise<string> {
  "use cache: remote";
  cacheTag(`ftc-season:${season}`);
  const result = await loadWeek(season, week, rate);
  cacheLife(ftcLife([{ start: week.from, end: week.to }], true, Date.now()));
  return JSON.stringify(result);
}

/** total, auto, teleop EPA, rank, then a rating for each bonus ranking point. An array because there are ~8,000 teams. */
export type FtcEpaRow = [number, number, number, number, ...number[]];
export type FtcEpa = { season: number; teams: Record<number, FtcEpaRow>; count: number };
export type FtcSeason = {
  teams: Record<number, Tally & { /** World ranks of `o`. */ r: number[] | null }>;
  /** Teams with an OPR, which the ranks are out of. */
  count: number;
  /** Only for the current season. */
  epa: FtcEpa | null;
};

const round = (v: number, digits: number) => Math.round(v * 10 ** digits) / 10 ** digits;

function rate(season: number, matches: RatedMatch[]): FtcEpa {
  const leads: Record<string, number> = lastSeason.season === season - 1 ? lastSeason.leads : {};
  const { teams } = rateSeason(matches, (t) => leads[t]);
  const rows: FtcEpa["teams"] = {};
  [...teams]
    .sort(([, a], [, b]) => b.v[0] - a.v[0])
    .forEach(([team, { v }], i) => {
      const [total, auto, teleop, ...bonus] = v;
      rows[team] = [round(total, 2), round(auto, 2), round(teleop, 2), i + 1, ...bonus.map((b) => round(b, 3))];
    });
  return { season, teams: rows, count: teams.size };
}

async function savedSeason(season: number): Promise<string> {
  "use cache: remote";
  const now = Date.now();
  const past = season < ftcSeasonFor(new Date(now));
  cacheLife(past ? seasonLife(true) : LIST_LIFE);
  cacheTag(`ftc-season:${season}`);
  const events = (await ftcEvents(season)).filter((e) => !e.remote && Date.parse(e.start) <= now);
  const matches: RatedMatch[] = [];
  const tallies = new Map<number, Tally>();
  for (const week of weeksOf(events)) {
    const recent = Date.parse(week.to) + RECENT > now;
    const result: WeekResult = recent ? await loadWeek(season, week, !past) : JSON.parse(await savedWeek(season, week, !past));
    for (const m of result.matches) matches.push(unpack(m));
    for (const [team, t] of Object.entries(result.tallies)) tallies.set(Number(team), addTally(tallies.get(Number(team)), t));
  }
  const ranked = [...tallies.values()].flatMap((t) => (t.o ? [t.o] : []));
  const at = [0, 1, 2].map((i) => places(ranked.map((o) => o[i])));
  const teams: FtcSeason["teams"] = {};
  for (const [team, t] of tallies) teams[team] = { ...t, o: t.o?.map((v) => round(v, 3)) ?? null, r: t.o?.map((v, i) => at[i].get(v)!) ?? null };
  return JSON.stringify({ teams, count: ranked.length, epa: past ? null : rate(season, matches) } satisfies FtcSeason);
}

/** In memory too: this is about 1 MB, and each read of a saved copy costs by its size. */
async function memorySeason(season: number): Promise<string> {
  "use cache";
  cacheLife(MEMORY_LIFE);
  return savedSeason(season);
}

const parsed = new Map<number, { text: string; season: FtcSeason }>();

const PATIENCE_MS = 8000;

/** Loads that are under way, so that visitors who come meanwhile share one instead of each starting their own. */
const underWay = new Map<number, Promise<string | null>>();

function load(season: number): Promise<string | null> {
  const known = underWay.get(season);
  if (known) return known;
  const loading = memorySeason(season)
    .catch(() => null)
    .finally(() => underWay.delete(season));
  underWay.set(season, loading);
  return loading;
}

/**
 * Null if FTCScout doesn't respond, or nothing is saved yet: the first load takes about a minute, so
 * it goes on after the page is sent and a later visit gets it.
 */
export async function ftcSeason(season: number, patience = PATIENCE_MS): Promise<FtcSeason | null> {
  const loading = load(season);
  const late = Symbol();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const text = await Promise.race([loading, new Promise<typeof late>((r) => (timer = setTimeout(r, patience, late)))]);
  clearTimeout(timer);
  if (text === late) {
    after(() => loading);
    return null;
  }
  if (text === null) return null;
  const known = parsed.get(season);
  if (known?.text === text) return known.season;
  const value = JSON.parse(text) as FtcSeason;
  parsed.set(season, { text, season: value });
  return value;
}

/** The current season's EPA. Null while it isn't ready. */
export async function ftcEpa(): Promise<FtcEpa | null> {
  return (await ftcSeason((await currentSeasons()).ftc))?.epa ?? null;
}
