import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { fetchJson } from "./http";

/**
 * The Blue Alliance API v3 (https://www.thebluealliance.com/apidocs/v3).
 * Needs a read key (TBA account → Read API Keys) in the TBA_API_KEY env var. Never sent to the browser.
 */
const BASE = "https://www.thebluealliance.com/api/v3";

export class MissingTbaKeyError extends Error {
  constructor() {
    super("TBA_API_KEY is not set");
  }
}

export function hasTbaKey(): boolean {
  return Boolean(process.env.TBA_API_KEY);
}

async function tba<T>(path: string): Promise<T | null> {
  const key = process.env.TBA_API_KEY;
  if (!key) throw new MissingTbaKeyError();
  return fetchJson<T>("The Blue Alliance", `${BASE}${path}`, { "X-TBA-Auth-Key": key });
}

/**
 * Check for the key *outside* the cache boundary: errors thrown inside "use cache" functions lose
 * their type (and, in production, their message), so the "add a key" notice couldn't be shown.
 */
function withKey<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
  return (...args: A): Promise<R> => (hasTbaKey() ? fn(...args) : Promise.reject(new MissingTbaKeyError()));
}

/* ---------- types (subset of the TBA schema) ---------- */

export type TbaTeam = {
  key: string;
  team_number: number;
  nickname: string;
  name: string;
  school_name: string | null;
  city: string | null;
  state_prov: string | null;
  country: string | null;
  website: string | null;
  rookie_year: number | null;
};

export type TbaEventSimple = {
  key: string;
  name: string;
  event_code: string;
  event_type: number;
  city: string | null;
  state_prov: string | null;
  country: string | null;
  start_date: string;
  end_date: string;
  year: number;
};

export type TbaEvent = TbaEventSimple & {
  short_name: string | null;
  event_type_string: string;
  week: number | null;
  location_name: string | null;
  website: string | null;
  timezone: string | null;
  webcasts: { type: string; channel: string }[];
};

export type TbaMatch = {
  key: string;
  comp_level: "qm" | "ef" | "qf" | "sf" | "f";
  set_number: number;
  match_number: number;
  alliances: {
    red: { score: number; team_keys: string[] };
    blue: { score: number; team_keys: string[] };
  };
  winning_alliance: "red" | "blue" | "";
  event_key: string;
  time: number | null;
  actual_time: number | null;
  predicted_time: number | null;
};

export type TbaRanking = {
  rank: number;
  team_key: string;
  matches_played: number;
  record: { wins: number; losses: number; ties: number } | null;
  sort_orders: number[] | null;
  dq: number;
};

export type TbaRankings = {
  rankings: TbaRanking[];
  sort_order_info: { name: string; precision: number }[] | null;
};

export type TbaOprs = {
  oprs: Record<string, number>;
  dprs: Record<string, number>;
  ccwms: Record<string, number>;
};

export type TbaTeamEventStatus = {
  overall_status_str: string | null;
  qual: { ranking: { rank: number; record: { wins: number; losses: number; ties: number } | null } | null; num_teams: number } | null;
} | null;

/* ---------- queries (all cached) ---------- */

async function cached_tbaTeam(num: number) {
  "use cache";
  cacheLife("days");
  cacheTag(`frc-team:${num}`);
  return tba<TbaTeam>(`/team/frc${num}`);
}

async function cached_tbaTeamYears(num: number) {
  "use cache";
  cacheLife("days");
  cacheTag(`frc-team:${num}`);
  return (await tba<number[]>(`/team/frc${num}/years_participated`)) ?? [];
}

async function cached_tbaTeamEvents(num: number, year: number) {
  "use cache";
  cacheLife("hours");
  cacheTag(`frc-team:${num}`);
  return (await tba<TbaEventSimple[]>(`/team/frc${num}/events/${year}/simple`)) ?? [];
}

async function cached_tbaTeamEventStatuses(num: number, year: number) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`frc-team:${num}`);
  return (await tba<Record<string, TbaTeamEventStatus>>(`/team/frc${num}/events/${year}/statuses`)) ?? {};
}

async function cached_tbaEvent(key: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(`frc-event:${key}`);
  return tba<TbaEvent>(`/event/${key}`);
}

async function cached_tbaEventTeams(key: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(`frc-event:${key}`);
  return (await tba<TbaTeam[]>(`/event/${key}/teams/simple`)) ?? [];
}

async function cached_tbaEventMatches(key: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`frc-event:${key}`);
  return (await tba<TbaMatch[]>(`/event/${key}/matches/simple`)) ?? [];
}

async function cached_tbaEventRankings(key: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`frc-event:${key}`);
  return tba<TbaRankings>(`/event/${key}/rankings`);
}

async function cached_tbaEventOprs(key: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`frc-event:${key}`);
  return tba<TbaOprs>(`/event/${key}/oprs`);
}

async function cached_tbaEvents(year: number) {
  "use cache";
  cacheLife("hours");
  cacheTag(`frc-events:${year}`);
  return (await tba<TbaEventSimple[]>(`/events/${year}/simple`)) ?? [];
}

/** Every team and event TBA knows, by key and name. Used for search. */
async function cached_tbaSearchIndex() {
  "use cache";
  cacheLife("days");
  return (
    (await tba<{ teams: { key: string; nickname: string }[]; events: { key: string; name: string }[] }>(
      `/search_index`,
    )) ?? { teams: [], events: [] }
  );
}

/* ---------- public API ---------- */

export const tbaTeam = withKey(cached_tbaTeam);
export const tbaTeamYears = withKey(cached_tbaTeamYears);
export const tbaTeamEvents = withKey(cached_tbaTeamEvents);
export const tbaTeamEventStatuses = withKey(cached_tbaTeamEventStatuses);
export const tbaEvent = withKey(cached_tbaEvent);
export const tbaEventTeams = withKey(cached_tbaEventTeams);
export const tbaEventMatches = withKey(cached_tbaEventMatches);
export const tbaEventRankings = withKey(cached_tbaEventRankings);
export const tbaEventOprs = withKey(cached_tbaEventOprs);
export const tbaEvents = withKey(cached_tbaEvents);
export const tbaSearchIndex = withKey(cached_tbaSearchIndex);

/* ---------- helpers ---------- */

const LEVEL_ORDER = { qm: 0, ef: 1, qf: 2, sf: 3, f: 4 } as const;

export function sortMatches(matches: TbaMatch[]): TbaMatch[] {
  return [...matches].sort(
    (a, b) =>
      LEVEL_ORDER[a.comp_level] - LEVEL_ORDER[b.comp_level] ||
      a.set_number - b.set_number ||
      a.match_number - b.match_number,
  );
}

export function tbaMatchLabel(m: Pick<TbaMatch, "comp_level" | "set_number" | "match_number">): string {
  if (m.comp_level === "qm") return `Q${m.match_number}`;
  if (m.comp_level === "f") return `F${m.match_number}`;
  // Since 2023 FRC playoffs are double elimination: semifinal "sets" are the bracket match numbers.
  if (m.comp_level === "sf") return `M${m.set_number}`;
  return `${m.comp_level.toUpperCase()}${m.set_number}-${m.match_number}`;
}

export const teamNumberFromKey = (key: string) => Number(key.replace(/^frc/, "").replace(/[A-Z]$/, ""));
