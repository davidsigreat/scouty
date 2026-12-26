import "server-only";
import { frcParts, type ScoreParts } from "@/lib/event/score-parts";
import { cacheLife, cacheTag } from "next/cache";
import { ftcLife, matchesLife, MEMORY_LIFE, seasonLife } from "./ftc-life";
import { fetchJson } from "./http";
import { frcSeasonFor } from "./seasons";
import type { PointsRow } from "./race/build";
import type { FrcDistrict, FrcRegional } from "./worlds/build";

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
  district?: { key: string } | null;
  /** Official season week, counted from 0. Only on lists of a year's events. */
  week?: number | null;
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
    red: { score: number; team_keys: string[]; surrogate_team_keys?: string[] };
    blue: { score: number; team_keys: string[]; surrogate_team_keys?: string[] };
  };
  winning_alliance: "red" | "blue" | "";
  event_key: string;
  time: number | null;
  actual_time: number | null;
  predicted_time: number | null;
};

export type TbaMatchFull = TbaMatch & {
  score_breakdown: { red: Record<string, unknown>; blue: Record<string, unknown> } | null;
  videos: { type: string; key: string }[];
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

export type TbaAlliance = {
  name: string | null;
  picks: string[];
  backup: { in: string; out: string } | null;
  declines: string[];
};

export type TbaAward = {
  name: string;
  award_type: number;
  recipient_list: { team_key: string | null; awardee: string | null }[];
};

export type TbaTeamEventStatus = {
  overall_status_str: string | null;
  qual: { ranking: { rank: number; record: { wins: number; losses: number; ties: number } | null } | null; num_teams: number } | null;
} | null;

const isPast = (year: number) => year < frcSeasonFor(new Date());

/* ---------- queries: cached ---------- */

async function cached_tbaTeam(num: number) {
  "use cache: remote";
  cacheLife("days");
  cacheTag(`frc-team:${num}`);
  return tba<TbaTeam>(`/team/frc${num}`);
}

async function cached_tbaTeamYears(num: number) {
  "use cache: remote";
  cacheLife("days");
  cacheTag(`frc-team:${num}`);
  return (await tba<number[]>(`/team/frc${num}/years_participated`)) ?? [];
}

async function cached_tbaTeamEvents(num: number, year: number) {
  "use cache: remote";
  cacheLife(seasonLife(isPast(year)));
  cacheTag(`frc-team:${num}`);
  return (await tba<TbaEventSimple[]>(`/team/frc${num}/events/${year}/simple`)) ?? [];
}

/** Every event a team has been at or signed up for, in any year. Not cached here: only the head to head uses it, and the CDN keeps that. */
async function get_tbaAllTeamEvents(num: number) {
  return (await tba<TbaEventSimple[]>(`/team/frc${num}/events/simple`)) ?? [];
}

/** A team's matches in a year. Not cached here, like tbaAllTeamEvents. */
async function get_tbaTeamMatches(num: number, year: number) {
  return (await tba<TbaMatch[]>(`/team/frc${num}/matches/${year}/simple`)) ?? [];
}

async function cached_tbaTeamEventStatuses(num: number, year: number) {
  "use cache: remote";
  cacheTag(`frc-team:${num}`);
  // Standings only move while the team is at an event.
  const events = await cached_tbaTeamEvents(num, year);
  cacheLife(ftcLife(events.map((e) => ({ start: e.start_date, end: e.end_date })), isPast(year), Date.now()));
  return (await tba<Record<string, TbaTeamEventStatus>>(`/team/frc${num}/events/${year}/statuses`)) ?? {};
}

/*
 * ---------- queries: one event, not cached here ----------
 * loadFrcEvent caches the event it builds from these as a single entry. Caching each part too would
 * cost 8 more cache writes per event.
 */

async function get_tbaEvent(key: string) {
  return tba<TbaEvent>(`/event/${key}`);
}

async function get_tbaEventTeams(key: string) {
  return (await tba<TbaTeam[]>(`/event/${key}/teams`)) ?? [];
}

/** Each season's bonus ranking points: score_breakdown field -> label, in display order. */
const BONUS_RP: Record<number, [string, string][]> = {
  2016: [["teleopDefensesBreached", "Breach"], ["teleopTowerCaptured", "Capture"]],
  2017: [["kPaRankingPointAchieved", "kPa"], ["rotorRankingPointAchieved", "Rotor"]],
  2018: [["autoQuestRankingPoint", "Auto Quest"], ["faceTheBossRankingPoint", "Face the Boss"]],
  2019: [["completeRocketRankingPoint", "Complete Rocket"], ["habDockingRankingPoint", "HAB Docking"]],
  2020: [["shieldEnergizedRankingPoint", "Shield Energized"], ["shieldOperationalRankingPoint", "Shield Operational"]],
  2021: [["shieldEnergizedRankingPoint", "Shield Energized"], ["shieldOperationalRankingPoint", "Shield Operational"]],
  2022: [["cargoBonusRankingPoint", "Cargo Bonus"], ["hangarBonusRankingPoint", "Hangar Bonus"]],
  2023: [["sustainabilityBonusAchieved", "Sustainability Bonus"], ["activationBonusAchieved", "Activation Bonus"]],
  2024: [["melodyBonusAchieved", "Melody Bonus"], ["ensembleBonusAchieved", "Ensemble Bonus"]],
  2025: [["autoBonusAchieved", "Auto Bonus"], ["coralBonusAchieved", "Coral Bonus"], ["bargeBonusAchieved", "Barge Bonus"]],
  2026: [["energizedAchieved", "Energized"], ["superchargedAchieved", "Supercharged"], ["traversalAchieved", "Traversal"]],
};

/** Bonus RP fields for a season; unknown (future) seasons are guessed from field names. */
function bonusFields(year: number, sample: Record<string, unknown> | undefined): [string, string][] {
  if (BONUS_RP[year]) return BONUS_RP[year];
  if (!sample) return [];
  return Object.keys(sample)
    .filter((k) => typeof sample[k] === "boolean" && /(BonusAchieved|RankingPoint|RankingPointAchieved)$/.test(k) && !/coopertition/i.test(k))
    .map((k) => [k, k.replace(/(Achieved|RankingPoint)$/g, "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase())]);
}

/** The match list doesn't need video links; drop them before caching. */
function dropVideos<T extends { videos?: unknown }>(m: T): Omit<T, "videos"> {
  const copy = { ...m };
  delete copy.videos;
  return copy;
}

export type TbaEventMatches = { matches: (TbaMatch & { bonus: { red: boolean[]; blue: boolean[] } | null })[]; bonusLabels: string[] };

async function get_tbaEventMatches(key: string): Promise<TbaEventMatches> {
  // The full match list includes score breakdowns; keep only the bonus RP flags from them.
  const raw = (await tba<TbaMatchFull[]>(`/event/${key}/matches`)) ?? [];
  const year = Number(key.slice(0, 4));
  const fields = bonusFields(year, raw.find((m) => m.score_breakdown)?.score_breakdown?.red);
  const flags = (b: Record<string, unknown> | undefined) => fields.map(([f]) => b?.[f] === true);
  return {
    bonusLabels: fields.map(([, label]) => label),
    matches: raw.map(({ score_breakdown, ...rest }) => ({
      ...dropVideos(rest),
      bonus: fields.length && score_breakdown ? { red: flags(score_breakdown.red), blue: flags(score_breakdown.blue) } : null,
    })),
  };
}

/** What the event's match list leaves out: score splits and videos, by match ("qm12"). */
export type TbaMatchExtras = Record<string, { red: ScoreParts | null; blue: ScoreParts | null; videos: { youtubeId: string | null; url: string }[] }>;

/** An event's matches with full score breakdowns and videos, as one entry that all its match pages share. */
async function cached_tbaEventMatchesFull(key: string): Promise<TbaMatchFull[]> {
  "use cache: remote";
  cacheTag(`frc-event:${key}`);
  const raw = (await tba<TbaMatchFull[]>(`/event/${key}/matches`)) ?? [];
  cacheLife(matchesLife(raw.map((m) => m.actual_time ?? m.time), raw.some((m) => m.alliances.red.score >= 0), isPast(Number(key.slice(0, 4))), Date.now()));
  return raw;
}

async function get_tbaEventMatchExtras(key: string): Promise<TbaMatchExtras> {
  const year = Number(key.slice(0, 4));
  const raw = await cached_tbaEventMatchesFull(key);
  return Object.fromEntries(
    raw.map((m) => [
      m.key.slice(m.key.indexOf("_") + 1),
      {
        red: frcParts(year, m.score_breakdown?.red, m.alliances.red.score),
        blue: frcParts(year, m.score_breakdown?.blue, m.alliances.blue.score),
        videos: (m.videos ?? []).flatMap((v): TbaMatchExtras[string]["videos"] =>
          v.type === "youtube"
            ? [{ youtubeId: v.key.split("?")[0], url: `https://www.youtube.com/watch?v=${v.key.replace("?", "&")}` }]
            : v.type === "tba"
              ? [{ youtubeId: null, url: `https://www.thebluealliance.com/match/${m.key}` }]
              : [],
        ),
      },
    ]),
  );
}

async function get_tbaMatch(key: string): Promise<TbaMatchFull | null> {
  return (await cached_tbaEventMatchesFull(key.split("_")[0])).find((m) => m.key === key) ?? null;
}

/** The team's FIRST avatar for a season as a data URL (40×40 PNG), falling back to the year before. Not cached here: only /api/avatar uses it, and the CDN keeps its responses. */
async function get_tbaTeamAvatar(number: number, year: number): Promise<string | null> {
  for (const y of [year, year - 1]) {
    const media = (await tba<{ type: string; details?: { base64Image?: string } }[]>(`/team/frc${number}/media/${y}`)) ?? [];
    const img = media.find((m) => m.type === "avatar")?.details?.base64Image;
    if (img) return `data:image/png;base64,${img}`;
  }
  return null;
}

async function get_tbaEventRankings(key: string) {
  return tba<TbaRankings>(`/event/${key}/rankings`);
}

async function get_tbaEventOprs(key: string) {
  return tba<TbaOprs>(`/event/${key}/oprs`);
}

async function get_tbaEventAlliances(key: string) {
  return (await tba<TbaAlliance[]>(`/event/${key}/alliances`)) ?? [];
}

async function get_tbaEventAwards(key: string) {
  return (await tba<TbaAward[]>(`/event/${key}/awards`)) ?? [];
}

async function cached_tbaEvents(year: number) {
  "use cache: remote";
  cacheLife(seasonLife(isPast(year)));
  cacheTag(`frc-events:${year}`);
  // TBA's short list has no weeks, so this trims the full one.
  return ((await tba<TbaEvent[]>(`/events/${year}`)) ?? []).map(
    ({ key, name, event_code, event_type, city, state_prov, country, start_date, end_date, district, week }): TbaEventSimple => ({
      key, name, event_code, event_type, city, state_prov, country, start_date, end_date, year, district: district && { key: district.key }, week,
    }),
  );
}

/*
 * ---------- queries: Worlds ----------
 * Not cached here: lib/worlds/load.ts and lib/race/load.ts cache what they build from them.
 */

async function get_tbaRegionalAdvancement(year: number) {
  return (await tba<Record<string, FrcRegional>>(`/regional_advancement/${year}`)) ?? {};
}

async function get_tbaDistricts(year: number) {
  return (await tba<{ key: string; display_name: string }[]>(`/districts/${year}`)) ?? [];
}

async function get_tbaDistrictAdvancement(key: string) {
  return tba<FrcDistrict["advancement"]>(`/district/${key}/advancement`);
}

/** Regional teams by points toward Worlds. Empty before the season. */
async function get_tbaRegionalRankings(year: number) {
  return (await tba<PointsRow[]>(`/regional_advancement/${year}/rankings`)) ?? [];
}

async function get_tbaDistrictRankings(key: string) {
  return (await tba<PointsRow[]>(`/district/${key}/rankings`)) ?? [];
}

async function get_tbaEventTeamKeys(key: string) {
  return (await tba<string[]>(`/event/${key}/teams/keys`)) ?? [];
}

/** TBA lists teams 500 numbers to a page. More than enough pages for every number in use. */
const TEAM_PAGES = 26;

/** Every team that competed in a year, with where it's from. */
async function cached_tbaSeasonTeams(year: number): Promise<{ n: number; name: string; state: string | null; country: string | null }[]> {
  "use cache: remote";
  cacheLife("days");
  type Simple = Pick<TbaTeam, "team_number" | "nickname" | "state_prov" | "country">;
  const pages = await Promise.all(Array.from({ length: TEAM_PAGES }, (_, i) => tba<Simple[]>(`/teams/${year}/${i}/simple`)));
  return pages.flatMap((p) => p ?? []).map((t) => ({ n: t.team_number, name: t.nickname, state: t.state_prov, country: t.country }));
}

/** Every team and event TBA knows, by key and name. Used for search. */
async function cached_tbaSearchIndex() {
  "use cache: remote";
  cacheLife("days");
  return (
    (await tba<{ teams: { key: string; nickname: string }[]; events: { key: string; name: string }[] }>(
      `/search_index`,
    )) ?? { teams: [], events: [] }
  );
}

type TbaInsight = { name: string; data: { rankings?: { value: number; contexts?: { match_key?: string; alliance?: string[] }[] }[] } };

/** TBA's own statistics for a season, such as its highest scores. Not cached here: the match records cache what they take from it. */
async function get_tbaInsights(year: number) {
  return (await tba<TbaInsight[]>(`/insights/${year}`)) ?? [];
}

/* ---------- public API ---------- */

/* Large lists that many pages read are kept in memory too (see MEMORY_LIFE). */

async function memory_tbaEvents(year: number) {
  "use cache";
  cacheLife(MEMORY_LIFE);
  return cached_tbaEvents(year);
}

async function memory_tbaSearchIndex() {
  "use cache";
  cacheLife(MEMORY_LIFE);
  return cached_tbaSearchIndex();
}

export const tbaTeam = withKey(cached_tbaTeam);
export const tbaTeamYears = withKey(cached_tbaTeamYears);
export const tbaTeamEvents = withKey(cached_tbaTeamEvents);
export const tbaTeamEventStatuses = withKey(cached_tbaTeamEventStatuses);
export const tbaAllTeamEvents = withKey(get_tbaAllTeamEvents);
export const tbaTeamMatches = withKey(get_tbaTeamMatches);
export const tbaEvent = withKey(get_tbaEvent);
export const tbaEventTeams = withKey(get_tbaEventTeams);
export const tbaEventMatches = withKey(get_tbaEventMatches);
export const tbaEventMatchExtras = withKey(get_tbaEventMatchExtras);
export const tbaMatch = withKey(get_tbaMatch);
export const tbaTeamAvatar = withKey(get_tbaTeamAvatar);
export const tbaEventRankings = withKey(get_tbaEventRankings);
export const tbaEventOprs = withKey(get_tbaEventOprs);
export const tbaEventAlliances = withKey(get_tbaEventAlliances);
export const tbaEventAwards = withKey(get_tbaEventAwards);
export const tbaEvents = withKey(memory_tbaEvents);
export const tbaRegionalAdvancement = withKey(get_tbaRegionalAdvancement);
export const tbaDistricts = withKey(get_tbaDistricts);
export const tbaDistrictAdvancement = withKey(get_tbaDistrictAdvancement);
export const tbaRegionalRankings = withKey(get_tbaRegionalRankings);
export const tbaDistrictRankings = withKey(get_tbaDistrictRankings);
export const tbaEventTeamKeys = withKey(get_tbaEventTeamKeys);
export const tbaSeasonTeams = withKey(cached_tbaSeasonTeams);
export const tbaInsights = withKey(get_tbaInsights);
export const tbaSearchIndex = withKey(memory_tbaSearchIndex);

/* ---------- helpers ---------- */

const LEVEL_ORDER = { qm: 0, ef: 1, qf: 2, sf: 3, f: 4 } as const;

export function sortMatches<M extends TbaMatch>(matches: M[]): M[] {
  return [...matches].sort(
    (a, b) =>
      LEVEL_ORDER[a.comp_level] - LEVEL_ORDER[b.comp_level] ||
      a.set_number - b.set_number ||
      a.match_number - b.match_number,
  );
}

