import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { backOff, fetchJson, request, RETRY_MS, UpstreamError } from "./http";
import type { RawTeam } from "./teams/ftc-record";
import { ftcLife, LIVE_LIFE, seasonLife } from "./ftc-life";
import { ftcAllianceScoreType, ftcSeasonFor, ftcSeasonTypeSuffix } from "./seasons";

/**
 * FTCScout (https://ftcscout.org) — free, no key. Data originates from the FIRST FTC Events API.
 * Its terms ask for ~1-2 requests/s: http.ts paces requests, and everything here is cached.
 */
const REST = "https://api.ftcscout.org/rest/v1";
const GQL = "https://api.ftcscout.org/graphql";

/**
 * Timeouts for one team or a few events. FTCScout answers those in about half a second (1.4 s at most
 * in 40 tries), or sometimes never, so this gives up early and asks once more.
 */
export const QUICK = [6000, 9000];

/** `timeouts`: how long each try may take. With more than one, it asks again after a timeout. */
export async function gql<T>(query: string, variables: Record<string, unknown>, timeouts: number[] = [15_000]): Promise<T> {
  const init = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query, variables }) };
  const ask = async () => {
    for (let i = 0; ; i++) {
      try {
        return await request("FTCScout", GQL, init, timeouts[i]);
      } catch (e) {
        if (!(e instanceof UpstreamError) || e.status !== 0 || i === timeouts.length - 1) throw e;
      }
    }
  };
  for (let attempt = 0; ; attempt++) {
    const res = await ask();
    if (!res.ok) throw new UpstreamError("FTCScout", res.status, `HTTP ${res.status}`);
    const body = (await res.json()) as { data?: T; errors?: { message: string }[] };
    if (!body.errors?.length) return body.data as T;
    const { message } = body.errors[0];
    // Its database is out of connections, which passes quickly.
    if (attempt || !message.includes("too many clients")) throw new UpstreamError("FTCScout", 200, message);
    await backOff("FTCScout", RETRY_MS);
  }
}

/* ---------- types ---------- */

export type FtcLocation = { venue?: string | null; city: string | null; state: string | null; country: string | null };

export type FtcEventSummary = {
  season: number;
  code: string;
  name: string;
  type: string;
  start: string;
  end: string;
  city: string | null;
  state: string | null;
  country: string | null;
  regionCode: string | null;
  remote: boolean;
  hasMatches: boolean;
};

export type FtcStats = {
  rank: number;
  rp: number;
  wins: number;
  losses: number;
  ties: number;
  qualMatchesPlayed: number;
  opr: { totalPointsNp: number; autoPoints: number; dcPoints: number };
  avg: { totalPointsNp: number };
};

export type FtcAllianceScore = {
  totalPoints: number;
  totalPointsNp: number;
  autoPoints: number;
  dcPoints: number;
  /** Bonus RP flags, keyed by the names in FtcEventDetail.rpFields. */
  [rp: string]: number | boolean;
};

export type FtcMatch = {
  id: number;
  matchNum: number;
  description: string;
  tournamentLevel: string;
  series: number;
  hasBeenPlayed: boolean;
  scheduledStartTime: string | null;
  actualStartTime: string | null;
  /** Empty at remote events, where teams played alone. */
  scores: { red?: FtcAllianceScore; blue?: FtcAllianceScore } | null;
  teams: { teamNumber: number; alliance: "Red" | "Blue"; station: string; allianceRole: string; surrogate: boolean }[];
};

export type FtcEventDetail = {
  /** Bonus RP fields present on each alliance score. */
  rpFields: string[];
  season: number;
  code: string;
  name: string;
  start: string;
  end: string;
  type: string;
  /** Each team played alone, at home (2020-21 and 2021-22). */
  remote: boolean;
  timezone: string;
  started: boolean;
  ongoing: boolean;
  finished: boolean;
  liveStreamURL: string | null;
  location: FtcLocation;
  teams: {
    teamNumber: number;
    team: { name: string; rookieYear: number | null; location: FtcLocation };
    /** At a remote event, only the rank, points and average. */
    stats: FtcStats | null;
  }[];
  matches: FtcMatch[];
  awards: { type: string; placement: number; teamNumber: number; personName: string | null }[];
};

export type FtcTeamDetail = {
  number: number;
  name: string;
  schoolName: string | null;
  rookieYear: number | null;
  website: string | null;
  avatar: string | null;
  activeSeasons: number[];
  location: FtcLocation;
  quickStats: {
    tot: { value: number; rank: number };
    auto: { value: number; rank: number };
    dc: { value: number; rank: number };
    count: number;
  } | null;
  events: {
    eventCode: string;
    event: { name: string; start: string; end: string; type: string; ongoing: boolean; /** Missing from copies saved before it was asked for. */ location?: FtcLocation };
    stats: FtcStats | null;
  }[];
  awards: { type: string; placement: number; eventCode: string }[];
};

export type FtcTeamSummary = { number: number; name: string; city: string | null; state: string | null; country: string | null };

/* ---------- season-specific GraphQL fragments ---------- */

export function statsFragment(season: number) {
  return `... on TeamEventStats${season}${ftcSeasonTypeSuffix(season)} {
    rank rp wins losses ties qualMatchesPlayed
    opr { totalPointsNp autoPoints dcPoints }
    avg { totalPointsNp }
  }`;
}

/** Remote events have no alliances, so no wins or OPRs worth showing. */
function remoteStatsFragment(season: number) {
  return ftcSeasonTypeSuffix(season) ? `... on TeamEventStats${season}Remote { rank rp avg { totalPointsNp } }` : "";
}

/** This season's bonus ranking point fields on an alliance score ("movementRp", ...); empty before 2025. */
export async function ftcRpFields(season: number): Promise<string[]> {
  "use cache: remote";
  cacheLife("days");
  const data = await gql<{ __type: { fields: { name: string }[] } | null }>(
    `query($n: String!) { __type(name: $n) { fields { name } } }`,
    { n: ftcAllianceScoreType(season) },
  );
  return (data.__type?.fields ?? []).map((f) => f.name).filter((n) => /Rp$/.test(n));
}

function scoresFragment(season: number, extra: string[] = []) {
  const a = ["totalPoints totalPointsNp autoPoints dcPoints", ...extra].join(" ");
  return `... on MatchScores${season}${ftcSeasonTypeSuffix(season)} { red { ${a} } blue { ${a} } }`;
}

/* ---------- queries (cached here, except ftcEvent) ---------- */

/** Teams that just loaded, with their matches: the team's record needs those a moment later. */
const justLoaded = new Map<string, { at: number; team: RawTeam | null }>();
const JUST_MS = 30_000;

/** What `ftcTeam` just loaded on this server, which saves asking FTCScout for the same team again. Undefined if it didn't. */
export function justLoadedTeam(number: number, season: number): RawTeam | null | undefined {
  const found = justLoaded.get(`${number}:${season}`);
  return found && Date.now() - found.at < JUST_MS ? found.team : undefined;
}

function remember(number: number, season: number, team: RawTeam | null) {
  const at = Date.now();
  for (const [key, old] of justLoaded) {
    if (at - old.at < JUST_MS) break; // oldest first
    justLoaded.delete(key);
  }
  const key = `${number}:${season}`;
  justLoaded.delete(key); // so it moves to the end
  justLoaded.set(key, { at, team });
}

/** The matches a team's record is counted from. */
export function teamMatchesFragment(season: number) {
  return `matches(season: $s) {
    eventCode alliance surrogate
    match { id actualStartTime scheduledStartTime tournamentLevel hasBeenPlayed scores { ... on MatchScores${season}${ftcSeasonTypeSuffix(season)} { red { totalPoints } blue { totalPoints } } } }
  }`;
}

export async function ftcTeam(number: number, season: number): Promise<FtcTeamDetail | null> {
  "use cache: remote";
  cacheTag(`ftc-team:${number}`);
  const data = await gql<{ teamByNumber: (FtcTeamDetail & RawTeam) | null }>(
    `query($n: Int!, $s: Int!) {
      teamByNumber(number: $n) {
        number name schoolName rookieYear website avatar activeSeasons
        location { city state country }
        quickStats(season: $s) { tot { value rank } auto { value rank } dc { value rank } count }
        events(season: $s) {
          eventCode
          event { name start end type ongoing location { city state country } }
          stats { ${statsFragment(season)} }
        }
        awards(season: $s) { type placement eventCode }
        ${teamMatchesFragment(season)}
      }
    }`,
    { n: number, s: season },
    QUICK,
  );
  remember(number, season, data.teamByNumber);
  // The matches aren't part of what's saved.
  const team: (FtcTeamDetail & { matches?: undefined }) | null = data.teamByNumber && { ...data.teamByNumber, matches: undefined };
  const now = new Date();
  cacheLife(team ? ftcLife(team.events.map((e) => ({ ...e.event, noResults: !e.stats })), season < ftcSeasonFor(now), now.getTime()) : LIVE_LIFE);
  return team;
}

type RawEvent = Omit<FtcEventDetail, "rpFields">;
type EventBatch = { codes: string[]; result: Promise<Record<string, RawEvent | null>> };
/** Events per request: FTCScout answers this many in about a second. */
const EVENT_BATCH = 4;
const eventBatches = new Map<number, EventBatch>();

/**
 * Events asked for within a moment of each other (a team's page) share requests. One request each
 * would make a team with 13 events wait 7 s just for its turns.
 */
async function batchedEvent(season: number, code: string, rpFields: string[]): Promise<RawEvent | null> {
  // Without the bonus fields the query is different, so it can't share a batch.
  const key = rpFields.length ? season : -season;
  let batch = eventBatches.get(key);
  if (!batch || (batch.codes.length >= EVENT_BATCH && !batch.codes.includes(code))) {
    const codes: string[] = [];
    const created: EventBatch = {
      codes,
      result: new Promise((r) => setTimeout(r, 30)).then(() => {
        if (eventBatches.get(key) === created) eventBatches.delete(key);
        const fields = `
          season code name start end type remote timezone started ongoing finished liveStreamURL
          location { venue city state country }
          teams { teamNumber team { name rookieYear location { city state country } } stats { ${statsFragment(season)} ${remoteStatsFragment(season)} } }
          matches {
            id matchNum description tournamentLevel series hasBeenPlayed scheduledStartTime actualStartTime
            scores { ${scoresFragment(season, rpFields)} }
            teams { teamNumber alliance station allianceRole surrogate }
          }
          awards { type placement teamNumber personName }`;
        return gql<Record<string, RawEvent | null>>(
          `query($s: Int!, ${codes.map((_, i) => `$c${i}: String!`).join(", ")}) {
            ${codes.map((_, i) => `e${i}: eventByCode(season: $s, code: $c${i}) { ${fields} }`).join("\n")}
          }`,
          { s: season, ...Object.fromEntries(codes.map((c, i) => [`c${i}`, c])) },
          QUICK,
        );
      }),
    };
    batch = created;
    eventBatches.set(key, batch);
  }
  if (!batch.codes.includes(code)) batch.codes.push(code);
  const at = batch.codes.indexOf(code);
  return (await batch.result)[`e${at}`] ?? null;
}

/**
 * Not cached here: the event loader caches what it builds from this. Caching both would let a
 * refresh of the loader pick up this one's old copy. `complete` is false when the bonus point
 * names couldn't be loaded, so the result shouldn't be kept for long.
 */
export async function ftcEvent(season: number, code: string): Promise<{ event: FtcEventDetail; complete: boolean } | null> {
  const rpFields = await ftcRpFields(season).catch(() => null);
  const event = await batchedEvent(season, code, rpFields ?? []);
  return event && { event: { ...event, rpFields: rpFields ?? [] }, complete: rpFields !== null };
}

type LogoBatch = { numbers: Set<number>; result: Promise<Record<string, { avatar: string | null } | null>> };
let logoBatch: LogoBatch | null = null;

/** Logos asked for within a moment of each other (a page of teams) go out as one request. */
function batchedLogo(number: number): Promise<string | null> {
  if (!logoBatch || logoBatch.numbers.size >= 50) {
    const numbers = new Set<number>();
    const batch: LogoBatch = {
      numbers,
      result: new Promise((r) => setTimeout(r, 60)).then(() => {
        if (logoBatch === batch) logoBatch = null;
        // Numbers are validated integers, so they're safe to put in the query.
        const fields = [...numbers].map((n) => `t${n}: teamByNumber(number: ${n}) { avatar }`).join(" ");
        return gql<Record<string, { avatar: string | null } | null>>(`{ ${fields} }`, {});
      }),
    };
    logoBatch = batch;
  }
  logoBatch.numbers.add(number);
  return logoBatch.result.then((r) => r[`t${number}`]?.avatar ?? null);
}

/** The team's avatar image URL on FTCScout's CDN, or null. Not cached here: only /api/avatar uses it, and the CDN keeps its responses. */
export async function ftcTeamAvatar(number: number): Promise<string | null> {
  return batchedLogo(number);
}

/** The teams signed up for an event. Not cached here: the Worlds list caches what it builds from this. */
export async function ftcEventTeamNumbers(season: number, code: string): Promise<number[]> {
  const data = await gql<{ eventByCode: { teams: { teamNumber: number }[] } | null }>(
    "query($s: Int!, $c: String!) { eventByCode(season: $s, code: $c) { teams { teamNumber } } }",
    { s: season, c: code },
  );
  return data.eventByCode?.teams.map((t) => t.teamNumber) ?? [];
}

/** Every event in a season (~1–2k). Used for the events list, search and "happening now". */
export async function ftcEvents(season: number): Promise<FtcEventSummary[]> {
  "use cache: remote";
  cacheLife(seasonLife(season < ftcSeasonFor(new Date())));
  cacheTag(`ftc-events:${season}`);
  type Raw = FtcEventSummary & { city: string | null };
  const raw = (await fetchJson<Raw[]>("FTCScout", `${REST}/events/search/${season}`)) ?? [];
  return raw.map((e) => ({
    season: e.season,
    code: e.code,
    name: e.name,
    type: e.type,
    start: e.start,
    end: e.end,
    city: e.city,
    state: e.state,
    country: e.country,
    regionCode: e.regionCode,
    remote: e.remote,
    hasMatches: e.hasMatches,
  }));
}

/** Every FTC team, one tab-separated line each: JSON for ~26,000 teams is over the cache's 2 MB limit. */
async function ftcTeamLines(): Promise<string> {
  "use cache: remote";
  cacheLife("days");
  const { teamsSearch } = await gql<{ teamsSearch: { number: number; name: string; location: FtcLocation }[] }>(
    "{ teamsSearch(limit: 100000) { number name location { city state country } } }",
    {},
    [30_000],
  );
  const clean = (s: string | null) => (s ?? "").replace(/\s+/g, " ").trim();
  return teamsSearch.map((t) => [t.number, clean(t.name), clean(t.location.city), clean(t.location.state), clean(t.location.country)].join("\t")).join("\n");
}

let parsed: { lines: string; teams: FtcTeamSummary[] } | null = null;

/** Every FTC team. Searching this list saves a request and a cache entry per search. */
export async function ftcAllTeams(): Promise<FtcTeamSummary[]> {
  const lines = await ftcTeamLines();
  if (parsed?.lines !== lines) {
    const teams = lines.split("\n").map((l) => {
      const [number, name, city, state, country] = l.split("\t");
      return { number: Number(number), name, city: city || null, state: state || null, country: country || null };
    });
    parsed = { lines, teams };
  }
  return parsed.teams;
}

export async function ftcTeamBasic(number: number): Promise<FtcTeamSummary | null> {
  return (await ftcAllTeams()).find((t) => t.number === number) ?? null;
}

/** Teams whose name contains `text`, names that start with it first. */
export async function ftcSearchTeams(text: string): Promise<FtcTeamSummary[]> {
  const needle = text.toLowerCase();
  const found = (await ftcAllTeams()).flatMap((team) => {
    const at = team.name.toLowerCase().indexOf(needle);
    return at < 0 ? [] : [{ team, starts: at === 0 }];
  });
  return found.sort((a, b) => Number(b.starts) - Number(a.starts)).map((f) => f.team);
}
