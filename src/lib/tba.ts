import "server-only";
import { frcParts, type ScoreParts } from "@/lib/event/score-parts";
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

/* ---------- queries (all cached) ---------- */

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
  cacheLife("hours");
  cacheTag(`frc-team:${num}`);
  return (await tba<TbaEventSimple[]>(`/team/frc${num}/events/${year}/simple`)) ?? [];
}

async function cached_tbaTeamEventStatuses(num: number, year: number) {
  "use cache: remote";
  cacheLife("minutes");
  cacheTag(`frc-team:${num}`);
  return (await tba<Record<string, TbaTeamEventStatus>>(`/team/frc${num}/events/${year}/statuses`)) ?? {};
}

async function cached_tbaEvent(key: string) {
  "use cache: remote";
  cacheLife("hours");
  cacheTag(`frc-event:${key}`);
  return tba<TbaEvent>(`/event/${key}`);
}

async function cached_tbaEventTeams(key: string) {
  "use cache: remote";
  cacheLife("hours");
  cacheTag(`frc-event:${key}`);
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

async function cached_tbaEventMatches(key: string): Promise<TbaEventMatches> {
  "use cache: remote";
  cacheLife("minutes");
  cacheTag(`frc-event:${key}`);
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

async function cached_tbaEventMatchExtras(key: string): Promise<TbaMatchExtras> {
  "use cache: remote";
  cacheLife("minutes");
  cacheTag(`frc-event:${key}`);
  const year = Number(key.slice(0, 4));
  const raw = (await tba<TbaMatchFull[]>(`/event/${key}/matches`)) ?? [];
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

async function cached_tbaMatch(key: string) {
  "use cache: remote";
  cacheLife("minutes");
  cacheTag(`frc-event:${key.split("_")[0]}`);
  return tba<TbaMatchFull>(`/match/${key}`);
}

/** The team's FIRST avatar for a season as a data URL (40×40 PNG), falling back to the year before. */
async function cached_tbaTeamAvatar(number: number, year: number): Promise<string | null> {
  "use cache: remote";
  cacheLife("days");
  cacheTag(`frc-team:${number}`);
  for (const y of [year, year - 1]) {
    const media = (await tba<{ type: string; details?: { base64Image?: string } }[]>(`/team/frc${number}/media/${y}`)) ?? [];
    const img = media.find((m) => m.type === "avatar")?.details?.base64Image;
    if (img) return `data:image/png;base64,${img}`;
  }
  return null;
}

async function cached_tbaEventRankings(key: string) {
  "use cache: remote";
  cacheLife("minutes");
  cacheTag(`frc-event:${key}`);
  return tba<TbaRankings>(`/event/${key}/rankings`);
}

async function cached_tbaEventOprs(key: string) {
  "use cache: remote";
  cacheLife("minutes");
  cacheTag(`frc-event:${key}`);
  return tba<TbaOprs>(`/event/${key}/oprs`);
}

async function cached_tbaEventAlliances(key: string) {
  "use cache: remote";
  cacheLife("minutes");
  cacheTag(`frc-event:${key}`);
  return (await tba<TbaAlliance[]>(`/event/${key}/alliances`)) ?? [];
}

async function cached_tbaEventAwards(key: string) {
  "use cache: remote";
  cacheLife("minutes");
  cacheTag(`frc-event:${key}`);
  return (await tba<TbaAward[]>(`/event/${key}/awards`)) ?? [];
}

async function cached_tbaEvents(year: number) {
  "use cache: remote";
  cacheLife("hours");
  cacheTag(`frc-events:${year}`);
  return (await tba<TbaEventSimple[]>(`/events/${year}/simple`)) ?? [];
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

/* ---------- public API ---------- */

export const tbaTeam = withKey(cached_tbaTeam);
export const tbaTeamYears = withKey(cached_tbaTeamYears);
export const tbaTeamEvents = withKey(cached_tbaTeamEvents);
export const tbaTeamEventStatuses = withKey(cached_tbaTeamEventStatuses);
export const tbaEvent = withKey(cached_tbaEvent);
export const tbaEventTeams = withKey(cached_tbaEventTeams);
export const tbaEventMatches = withKey(cached_tbaEventMatches);
export const tbaEventMatchExtras = withKey(cached_tbaEventMatchExtras);
export const tbaMatch = withKey(cached_tbaMatch);
export const tbaTeamAvatar = withKey(cached_tbaTeamAvatar);
export const tbaEventRankings = withKey(cached_tbaEventRankings);
export const tbaEventOprs = withKey(cached_tbaEventOprs);
export const tbaEventAlliances = withKey(cached_tbaEventAlliances);
export const tbaEventAwards = withKey(cached_tbaEventAwards);
export const tbaEvents = withKey(cached_tbaEvents);
export const tbaSearchIndex = withKey(cached_tbaSearchIndex);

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

