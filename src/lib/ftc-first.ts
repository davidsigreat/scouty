import "server-only";
import { createHash } from "node:crypto";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";
import {
  allianceTeams,
  levelOf,
  logoFiles,
  matchId,
  remoteStandings,
  standings,
  toAwards,
  toEvent,
  toMatches,
  toTeam,
  type FtcAward,
  type FtcEventSummary,
  type FtcMatch,
  type FtcStanding,
  type FtcTeamInfo,
  type RawAlliance,
  type RawAward,
  type RawFtcEvent,
  type RawFtcTeam,
  type RawHybrid,
  type RawRanking,
  type RawScores,
} from "./ftc-convert";
import { eventLife, ftcLife, isSettled, MEMORY_LIFE, seasonLife } from "./ftc-life";
import { hasFtcKey, MissingFtcKeyError, official } from "./ftc-official";
import { ftcTeamBasic } from "./ftcscout";
import { request, UpstreamError } from "./http";
import { currentSeasons, ftcSeasonFor } from "./seasons";

/**
 * FTC teams, events, matches, awards and logos, from FIRST. OPR and world rankings, which FIRST
 * doesn't have, come from FTCScout (see ftcscout.ts and ftc-epa/season.ts).
 */

/** Checked outside "use cache", where errors lose their type. */
function needKey() {
  if (!hasFtcKey()) throw new MissingFtcKeyError();
}

const list = async <K extends string, T>(key: K, path: string): Promise<T[]> => (await official<Record<K, T[] | null>>(path))?.[key] ?? [];

/* ---------- events ---------- */

async function savedEvents(season: number): Promise<FtcEventSummary[]> {
  "use cache: remote";
  cacheLife(seasonLife(season < ftcSeasonFor(new Date())));
  cacheTag(`ftc-events:${season}`);
  return (await list<"events", RawFtcEvent>("events", `/${season}/events`)).map((e) => toEvent(e, season));
}

/** Kept in memory too: many pages read this large list, and each read of a saved copy costs by its size. */
async function memoryEvents(season: number): Promise<FtcEventSummary[]> {
  "use cache";
  cacheLife(MEMORY_LIFE);
  return savedEvents(season);
}

/** Every event in a season (~1–2k). Used for the events list, search and "happening now". */
export async function ftcEvents(season: number): Promise<FtcEventSummary[]> {
  needKey();
  return memoryEvents(season);
}

export type FtcEventHead = FtcEventSummary & {
  venue: string | null;
  timezone: string | null;
  stream: string | null;
  /** Has results. */
  scored: boolean;
  /** Changes when FIRST's schedule, scores or awards do. Empty once the event is long over. */
  stamp: string;
};

const qualPath = (season: number, code: string) => `/${season}/schedule/${code}/qual/hybrid`;
const playoffPath = (season: number, code: string) => `/${season}/schedule/${code}/playoff/hybrid`;
const awardsPath = (season: number, code: string) => `/${season}/awards/${code}`;

/**
 * What an event is, and whether it changed. This small copy is refreshed often while an event is on;
 * the event itself is only worked out and saved again when `stamp` is new.
 */
async function savedHead(season: number, code: string): Promise<FtcEventHead | null> {
  "use cache: remote";
  cacheTag(`ftc-event:${season}:${code}`);
  const [raw] = await list<"events", RawFtcEvent>("events", `/${season}/events?eventCode=${code}`);
  if (!raw) {
    cacheLife("hours");
    return null;
  }
  const event = toEvent(raw, season);
  const now = Date.now();
  const about = { ...event, venue: raw.venue?.trim() || null, timezone: raw.timezone, stream: raw.liveStreamUrl || null };
  if (isSettled(event.end, now)) {
    cacheLife(eventLife(event, true, now));
    return { ...about, scored: true, stamp: "" };
  }
  const [qual, playoff, awards] = await Promise.all([
    list<"schedule", RawHybrid>("schedule", qualPath(season, code)),
    list<"schedule", RawHybrid>("schedule", playoffPath(season, code)),
    list<"awards", RawAward>("awards", awardsPath(season, code)),
  ]);
  const scored = qual.concat(playoff).some((m) => m.scoreRedFinal !== null);
  cacheLife(eventLife(event, scored, now));
  const stamp = createHash("sha1").update(JSON.stringify([qual, playoff, awards])).digest("base64url").slice(0, 12);
  return { ...about, scored, stamp };
}

export const ftcEventHead = cache(async (season: number, code: string): Promise<FtcEventHead | null> => {
  needKey();
  return savedHead(season, code);
});

export type FtcEventDetail = {
  matches: FtcMatch[];
  /** Names of the bonus ranking points: "movementRP". */
  bonus: string[];
  standings: FtcStanding[];
  teams: FtcTeamInfo[];
  alliances: { seed: number; name: string; teams: number[]; backup: number | null }[];
  awards: FtcAward[];
};

/** Not cached here: the event loader saves what it builds from this. */
export async function ftcEventDetail({ season, code, remote, timezone, scored }: FtcEventHead): Promise<FtcEventDetail> {
  const [teams, qual, playoff, awards] = await Promise.all([
    list<"teams", RawFtcTeam>("teams", `/${season}/teams?eventCode=${code}`),
    list<"schedule", RawHybrid>("schedule", qualPath(season, code)),
    list<"schedule", RawHybrid>("schedule", playoffPath(season, code)),
    list<"awards", RawAward>("awards", awardsPath(season, code)),
  ]);
  const scores = (level: string) => list<"matchScores", RawScores>("matchScores", `/${season}/scores/${code}/${level}`);
  // The schedule already has totals and auto. The rest is only needed for bonus ranking points
  // (quals, 2025 on) and the endgame (until 2023).
  const [qualScores, playoffScores, rankings, alliances] = await Promise.all([
    qual.length && scored && !remote && season !== 2024 ? scores("qual") : [],
    playoff.length && !remote && season <= 2023 ? scores("playoff") : [],
    qual.length && scored && !remote ? list<"rankings", RawRanking>("rankings", `/${season}/rankings/${code}`) : [],
    remote ? [] : list<"alliances", RawAlliance>("alliances", `/${season}/alliances/${code}`),
  ]);
  const { matches, bonus } = toMatches(season, remote ? [] : [...qual, ...playoff], [...qualScores, ...playoffScores], timezone);
  return {
    matches,
    bonus,
    standings: remote ? remoteStandings(qual) : standings(season, matches, rankings),
    teams: teams.map(toTeam),
    alliances: alliances
      .map((a) => ({ seed: a.number, name: `Alliance ${a.number}`, teams: allianceTeams(a), backup: a.backup?.teamNumber || null }))
      .filter((a) => a.teams.length)
      .sort((a, b) => a.seed - b.seed),
    awards: toAwards(awards),
  };
}

/** Every number FIRST has for each match, by the match's id. */
export async function ftcMatchScores(head: FtcEventHead): Promise<Map<number, { red: Record<string, unknown>; blue: Record<string, unknown> }>> {
  const { season, code } = head;
  const both = await Promise.all(["qual", "playoff"].map((level) => list<"matchScores", RawScores>("matchScores", `/${season}/scores/${code}/${level}`)));

  return new Map(
    both.flat().flatMap((s) => {
      const level = levelOf(s.matchLevel);
      const side = (color: string) => s.alliances?.find((a) => a.alliance === color);
      const [red, blue] = [side("Red"), side("Blue")];
      return level && red && blue ? [[matchId(level, s.matchSeries ?? 0, s.matchNumber), { red, blue }] as const] : [];
    }),
  );
}

/** The teams signed up for an event. Not cached here: the Worlds list caches what it builds from this. */
export async function ftcEventTeamNumbers(season: number, code: string): Promise<number[]> {
  return (await list<"teams", RawFtcTeam>("teams", `/${season}/teams?eventCode=${code}`)).map((t) => t.teamNumber);
}

/* ---------- teams ---------- */

export type FtcTeamDetail = FtcTeamInfo & {
  /** This season's, in date order. */
  events: FtcEventSummary[];
  awards: { type: string; placement: number; eventCode: string }[];
};

/** While a team is at an event, its awards needn't be looked up by the minute. */
const TEAM_REFRESH = 10 * 60;

async function savedTeam(number: number, season: number): Promise<FtcTeamDetail | null> {
  "use cache: remote";
  cacheTag(`ftc-team:${number}`);
  const [[raw], events, awards] = await Promise.all([
    list<"teams", RawFtcTeam>("teams", `/${season}/teams?teamNumber=${number}`),
    list<"events", RawFtcEvent>("events", `/${season}/events?teamNumber=${number}`),
    list<"awards", RawAward>("awards", `/${season}/awards/${number}`),
  ]);
  const now = new Date();
  const past = season < ftcSeasonFor(now);
  // A team that didn't sign up for this season is still a team.
  const basic = raw ? null : await ftcTeamBasic(number).catch(() => null);
  if (!raw && !basic) {
    cacheLife("hours");
    return null;
  }
  const info: FtcTeamInfo = raw ? toTeam(raw) : { number, name: basic!.name, schoolName: null, rookieYear: null, website: null, location: { city: basic!.city, state: basic!.state, country: basic!.country } };
  const played = events.map((e) => toEvent(e, season)).sort((a, b) => a.start.localeCompare(b.start));
  const life = ftcLife(played, past, now.getTime());
  cacheLife({ ...life, revalidate: Math.max(life.revalidate, TEAM_REFRESH) });
  return {
    ...info,
    events: played,
    awards: awards.flatMap((a) => (a.eventCode ? toAwards([a]).map(({ type, placement }) => ({ type, placement, eventCode: a.eventCode! })) : [])),
  };
}

/** A team, with its events and awards in a season. Null if there's no such team. */
export const ftcTeam = cache(async (number: number, season: number): Promise<FtcTeamDetail | null> => {
  needKey();
  return savedTeam(number, season);
});

/** The codes of a team's events in a season, for looking through many seasons at once. */
export const ftcTeamEventList = async (number: number, season: number): Promise<FtcEventSummary[]> => {
  needKey();
  return (await list<"events", RawFtcEvent>("events", `/${season}/events?teamNumber=${number}`)).map((e) => toEvent(e, season));
};

/* ---------- logos ---------- */

/**
 * FIRST's event portal has a style sheet with every team's logo for a season. It needs no key. The
 * older ftc-scoring address redirects here, but its redirect breaks for team numbers over 999.
 */
const LOGOS = "https://event-portal.firstinspires.org";
/** A team's last logo is used for this many seasons after it. */
const LOGO_SEASONS = 3;

async function savedLogos(season: number): Promise<Record<number, string>> {
  "use cache: remote";
  if (season < ftcSeasonFor(new Date())) cacheLife(seasonLife(true));
  else cacheLife("days");
  const res = await request("FIRST logos", `${LOGOS}/ftc/${season}/avatars/composed.css`, {}, 15_000);
  if (res.status === 404) return {};
  if (!res.ok) throw new UpstreamError("FIRST logos", res.status, `HTTP ${res.status}`);
  return Object.fromEntries(logoFiles(await res.text()));
}

async function memoryLogos(season: number): Promise<Record<number, string>> {
  "use cache";
  cacheLife(MEMORY_LIFE);
  return savedLogos(season);
}

/** The address of a team's newest logo, or null. */
export async function ftcTeamLogo(number: number): Promise<string | null> {
  const { ftc } = await currentSeasons();
  for (let season = ftc; season > ftc - LOGO_SEASONS; season--) {
    const file = (await memoryLogos(season))[number];
    if (file) return `${LOGOS}${file}`;
  }
  return null;
}
