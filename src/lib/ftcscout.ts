import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { fetchJson, UpstreamError, USER_AGENT } from "./http";
import { ftcSeasonTypeSuffix } from "./seasons";

/**
 * FTCScout (https://ftcscout.org) — free, no key. Data originates from the FIRST FTC Events API.
 * Please keep request volume low (~1-2 req/s); everything here is cached.
 */
const REST = "https://api.ftcscout.org/rest/v1";
const GQL = "https://api.ftcscout.org/graphql";

async function gql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  let res: Response;
  try {
    res = await fetch(GQL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": USER_AGENT },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (e) {
    throw new UpstreamError("FTCScout", 0, `request failed (${(e as Error).message})`);
  }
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

export type FtcAllianceScore = { totalPoints: number; totalPointsNp: number; autoPoints: number; dcPoints: number };

export type FtcMatch = {
  id: number;
  matchNum: number;
  description: string;
  tournamentLevel: string;
  series: number;
  hasBeenPlayed: boolean;
  scheduledStartTime: string | null;
  scores: { red: FtcAllianceScore; blue: FtcAllianceScore } | null;
  teams: { teamNumber: number; alliance: "Red" | "Blue"; station: string }[];
};

export type FtcEventDetail = {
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
  teams: { teamNumber: number; team: { name: string }; stats: FtcStats | null }[];
  matches: FtcMatch[];
  awards: { type: string; placement: number; teamNumber: number }[];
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

function statsFragment(season: number) {
  return `... on TeamEventStats${season}${ftcSeasonTypeSuffix(season)} {
    rank rp wins losses ties qualMatchesPlayed
    opr { totalPointsNp autoPoints dcPoints }
    avg { totalPointsNp }
  }`;
}

function scoresFragment(season: number) {
  const a = "totalPoints totalPointsNp autoPoints dcPoints";
  return `... on MatchScores${season}${ftcSeasonTypeSuffix(season)} { red { ${a} } blue { ${a} } }`;
}

/* ---------- queries (all cached) ---------- */

export async function ftcTeam(number: number, season: number): Promise<FtcTeamDetail | null> {
  "use cache";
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
  "use cache";
  cacheLife("minutes");
  cacheTag(`ftc-event:${season}:${code}`);
  const data = await gql<{ eventByCode: FtcEventDetail | null }>(
    `query($s: Int!, $c: String!) {
      eventByCode(season: $s, code: $c) {
        season code name start end type timezone started ongoing finished liveStreamURL
        location { venue city state country }
        teams { teamNumber team { name } stats { ${statsFragment(season)} } }
        matches {
          id matchNum description tournamentLevel series hasBeenPlayed scheduledStartTime
          scores { ${scoresFragment(season)} }
          teams { teamNumber alliance station }
        }
        awards { type placement teamNumber }
      }
    }`,
    { s: season, c: code },
  );
  return data.eventByCode;
}

/** Every event in a season (~1–2k). Used for the events list, search and "happening now". */
export async function ftcEvents(season: number): Promise<FtcEventSummary[]> {
  "use cache";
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
  "use cache";
  cacheLife("days");
  cacheTag(`ftc-team:${number}`);
  const t = await fetchJson<FtcTeamSummary>("FTCScout", `${REST}/teams/${number}`);
  return t ? { number: t.number, name: t.name, city: t.city, state: t.state, country: t.country } : null;
}

export async function ftcSearchTeams(text: string): Promise<FtcTeamSummary[]> {
  "use cache";
  cacheLife("days");
  const raw =
    (await fetchJson<FtcTeamSummary[]>(
      "FTCScout",
      `${REST}/teams/search?searchText=${encodeURIComponent(text)}&limit=20`,
    )) ?? [];
  return raw.map(({ number, name, city, state, country }) => ({ number, name, city, state, country }));
}

/* ---------- helpers ---------- */

/** Human label for an FTCScout match. FTCScout already provides one ("Q-12", "M-3", "M-1.2"). */
export function ftcMatchLabel(m: Pick<FtcMatch, "description" | "tournamentLevel" | "id">): string {
  return m.description || `${m.tournamentLevel} ${m.id}`;
}
