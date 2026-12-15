import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { fetchJson, request, UpstreamError } from "./http";
import { ftcSeasonTypeSuffix } from "./seasons";

/**
 * FTCScout (https://ftcscout.org) — free, no key. Data originates from the FIRST FTC Events API.
 * Its terms ask for ~1-2 requests/s: http.ts paces requests, and everything here is cached.
 */
const REST = "https://api.ftcscout.org/rest/v1";
const GQL = "https://api.ftcscout.org/graphql";

export async function gql<T>(query: string, variables: Record<string, unknown>, timeoutMs = 15_000): Promise<T> {
  const res = await request(
    "FTCScout",
    GQL,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query, variables }) },
    timeoutMs,
  );
  if (!res.ok) throw new UpstreamError("FTCScout", res.status, `HTTP ${res.status}`);
  const body = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (body.errors?.length) throw new UpstreamError("FTCScout", 200, body.errors[0].message);
  return body.data as T;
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
  scores: { red: FtcAllianceScore; blue: FtcAllianceScore } | null;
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
  timezone: string;
  started: boolean;
  ongoing: boolean;
  finished: boolean;
  liveStreamURL: string | null;
  location: FtcLocation;
  teams: {
    teamNumber: number;
    team: { name: string; rookieYear: number | null; location: FtcLocation };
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
    event: { name: string; start: string; end: string; type: string; ongoing: boolean };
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

/** This season's bonus ranking point fields on an alliance score ("movementRp", ...); empty before 2025. */
async function ftcRpFields(season: number): Promise<string[]> {
  "use cache: remote";
  cacheLife("days");
  const data = await gql<{ __type: { fields: { name: string }[] } | null }>(
    `query($n: String!) { __type(name: $n) { fields { name } } }`,
    { n: `MatchScores${season}${ftcSeasonTypeSuffix(season)}Alliance` },
  );
  return (data.__type?.fields ?? []).map((f) => f.name).filter((n) => /Rp$/.test(n));
}

function scoresFragment(season: number, extra: string[] = []) {
  const a = ["totalPoints totalPointsNp autoPoints dcPoints", ...extra].join(" ");
  return `... on MatchScores${season}${ftcSeasonTypeSuffix(season)} { red { ${a} } blue { ${a} } }`;
}

/* ---------- queries (all cached) ---------- */

export async function ftcTeam(number: number, season: number): Promise<FtcTeamDetail | null> {
  "use cache: remote";
  cacheLife("minutes");
  cacheTag(`ftc-team:${number}`);
  const data = await gql<{ teamByNumber: FtcTeamDetail | null }>(
    `query($n: Int!, $s: Int!) {
      teamByNumber(number: $n) {
        number name schoolName rookieYear website avatar activeSeasons
        location { city state country }
        quickStats(season: $s) { tot { value rank } auto { value rank } dc { value rank } count }
        events(season: $s) {
          eventCode
          event { name start end type ongoing }
          stats { ${statsFragment(season)} }
        }
        awards(season: $s) { type placement eventCode }
      }
    }`,
    { n: number, s: season },
  );
  return data.teamByNumber;
}

export async function ftcEvent(season: number, code: string): Promise<FtcEventDetail | null> {
  "use cache: remote";
  cacheLife("minutes");
  cacheTag(`ftc-event:${season}:${code}`);
  const rpFields = await ftcRpFields(season).catch(() => [] as string[]);
  const data = await gql<{ eventByCode: FtcEventDetail | null }>(
    `query($s: Int!, $c: String!) {
      eventByCode(season: $s, code: $c) {
        season code name start end type timezone started ongoing finished liveStreamURL
        location { venue city state country }
        teams { teamNumber team { name rookieYear location { city state country } } stats { ${statsFragment(season)} } }
        matches {
          id matchNum description tournamentLevel series hasBeenPlayed scheduledStartTime
          scores { ${scoresFragment(season, rpFields)} }
          teams { teamNumber alliance station allianceRole surrogate }
        }
        awards { type placement teamNumber personName }
      }
    }`,
    { s: season, c: code },
  );
  return data.eventByCode ? { ...data.eventByCode, rpFields } : null;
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

/** The team's avatar image URL on FTCScout's CDN, or null. */
export async function ftcTeamAvatar(number: number): Promise<string | null> {
  "use cache: remote";
  cacheLife("days");
  cacheTag(`ftc-team:${number}`);
  return batchedLogo(number);
}

/** Every event in a season (~1–2k). Used for the events list, search and "happening now". */
export async function ftcEvents(season: number): Promise<FtcEventSummary[]> {
  "use cache: remote";
  cacheLife("hours");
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

export async function ftcTeamBasic(number: number): Promise<FtcTeamSummary | null> {
  "use cache: remote";
  cacheLife("days");
  cacheTag(`ftc-team:${number}`);
  const t = await fetchJson<FtcTeamSummary>("FTCScout", `${REST}/teams/${number}`);
  return t ? { number: t.number, name: t.name, city: t.city, state: t.state, country: t.country } : null;
}

export async function ftcSearchTeams(text: string): Promise<FtcTeamSummary[]> {
  "use cache: remote";
  cacheLife("days");
  const raw =
    (await fetchJson<FtcTeamSummary[]>(
      "FTCScout",
      `${REST}/teams/search?searchText=${encodeURIComponent(text)}&limit=20`,
    )) ?? [];
  return raw.map(({ number, name, city, state, country }) => ({ number, name, city, state, country }));
}
