import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { matchesLife, seasonLife } from "./ftc-life";
import { fetchJson } from "./http";
import type { RecentMatch } from "./prep/predict";
import type { Odds } from "./records/build";
import { frcSeasonFor } from "./seasons";
import type { WLT } from "./teams/record";

/**
 * Statbotics — FRC EPA ratings, no key.
 *
 * statbotics.io itself is paused (HTTP 402) and its public /v3 API returns 500s, so by default we use
 * the community mirror at statbotics.popcornpenguins.com (a fork of the same code, same API).
 * Set STATBOTICS_API_URL to switch back (e.g. "https://api.statbotics.io/v3") once it recovers.
 *
 * The API publishes no response schemas, so every field is read defensively,
 * and failures return null: Statbotics is optional, pages must work without it.
 */
export const STATBOTICS_API = (process.env.STATBOTICS_API_URL || "https://api-statbotics.popcornpenguins.com/v3").replace(/\/+$/, "");

export type Epa = {
  total: number | null;
  auto: number | null;
  teleop: number | null;
  endgame: number | null;
  rank: number | null;
  teamCount: number | null;
  /** Official matches, playoffs included. */
  record: WLT | null;
};

type Raw = Record<string, unknown>;

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

function get(obj: unknown, ...path: string[]): unknown {
  let cur: unknown = obj;
  for (const p of path) {
    if (cur && typeof cur === "object" && p in cur) cur = (cur as Raw)[p];
    else return undefined;
  }
  return cur;
}

function parseEpa(raw: unknown): Epa | null {
  const epa = get(raw, "epa");
  if (!epa) return null;
  const [wins, losses, ties] = ["wins", "losses", "ties"].map((k) => num(get(raw, "record", k)));
  const meanOr = (v: unknown) => num(get(v, "mean")) ?? num(v);
  return {
    total: meanOr(get(epa, "total_points")),
    auto: num(get(epa, "breakdown", "auto_points")),
    teleop: num(get(epa, "breakdown", "teleop_points")),
    endgame: num(get(epa, "breakdown", "endgame_points")),
    rank: num(get(epa, "ranks", "total", "rank")),
    teamCount: num(get(epa, "ranks", "total", "team_count")),
    record: wins === null || losses === null ? null : { wins, losses, ties: ties ?? 0 },
  };
}

/** Statbotics refuses to answer about earlier years. */
export const SB_FIRST_YEAR = 2002;
const TIMEOUT_MS = 4000;
const isPast = (year: number) => year < frcSeasonFor(new Date());

// Cached functions throw on failure, so errors are never cached: once Statbotics recovers, the next
// request picks the data up. The exported wrappers turn failures into "no data".
async function cachedTeamYear(team: number, year: number): Promise<Epa | null> {
  "use cache: remote";
  cacheLife(seasonLife(isPast(year)));
  cacheTag(`frc-team:${team}`);
  // The list, not /team_year/254/2026: that one answers 500 for a team that didn't play, which can't be told from an outage.
  const rows = await fetchJson<Raw[]>("Statbotics", `${STATBOTICS_API}/team_years?team=${team}&year=${year}`, {}, TIMEOUT_MS);
  return parseEpa(rows?.[0]);
}

/**
 * EPA for every team at an event, keyed by team number. Throws if Statbotics doesn't respond. Not
 * cached here: loadFrcEvent caches what it builds from this.
 */
export async function sbEventEpas(eventKey: string): Promise<Record<number, Epa>> {
  const rows =
    (await fetchJson<Raw[]>("Statbotics", `${STATBOTICS_API}/team_events?event=${eventKey}&limit=100`, {}, TIMEOUT_MS)) ?? [];
  const out: Record<number, Epa> = {};
  for (const r of rows) {
    const team = num(get(r, "team"));
    const epa = parseEpa(r);
    if (team && epa) out[team] = epa;
  }
  return out;
}

export async function sbTeamYear(team: number, year: number): Promise<Epa | null> {
  if (year < SB_FIRST_YEAR) return null;
  try {
    return await cachedTeamYear(team, year);
  } catch {
    return null;
  }
}

async function cachedScoreSpread(year: number): Promise<number | null> {
  "use cache: remote";
  cacheLife("hours");
  return num(get(await fetchJson<Raw>("Statbotics", `${STATBOTICS_API}/year/${year}`, {}, TIMEOUT_MS), "score_sd"));
}

/** Standard deviation of a season's alliance scores, which Statbotics' win chances depend on. */
export async function sbScoreSpread(year: number): Promise<number | null> {
  if (year < SB_FIRST_YEAR) return null;
  try {
    return await cachedScoreSpread(year);
  } catch {
    return null;
  }
}

async function cachedRecent(team: number, year: number): Promise<RecentMatch[]> {
  "use cache: remote";
  cacheLife(seasonLife(isPast(year)));
  cacheTag(`frc-team:${team}`);
  const raw = (await fetchJson<Raw[]>("Statbotics", `${STATBOTICS_API}/matches?team=${team}&year=${year}&metric=time&ascending=false&limit=15`, {}, 8000)) ?? [];
  const at = (m: Raw) => num(m.time) ?? num(m.predicted_time) ?? 0;
  return raw
    .filter((m) => m.status === "Completed")
    .sort((a, b) => at(b) - at(a))
    .flatMap((m): RecentMatch[] => {
      const [red, blue] = [num(get(m, "result", "red_score")), num(get(m, "result", "blue_score"))];
      const reds = get(m, "alliances", "red", "team_keys");
      if (red === null || blue === null || !Array.isArray(reds)) return [];
      const [us, them] = reds.includes(team) ? [red, blue] : [blue, red];
      return [{ us, them, result: us > them ? "W" : us < them ? "L" : "T" }];
    })
    .slice(0, 5);
}

/** A team's latest matches, newest first. Empty if Statbotics is unavailable. */
export async function sbRecentMatches(team: number, year: number): Promise<RecentMatch[]> {
  if (year < SB_FIRST_YEAR) return [];
  try {
    return await cachedRecent(team, year);
  } catch {
    return [];
  }
}

export type MatchPrediction = { redWinProb: number; redScore: number | null; blueScore: number | null };

/**
 * Predictions for all of an event's matches, by match key: one entry that its match pages share.
 * Empty for events Statbotics doesn't cover, such as most offseason ones.
 */
async function cachedEventPreds(eventKey: string): Promise<Record<string, MatchPrediction>> {
  "use cache: remote";
  cacheTag(`frc-event:${eventKey}`);
  const raw = (await fetchJson<Raw[]>("Statbotics", `${STATBOTICS_API}/matches?event=${eventKey}&limit=1000`, {}, TIMEOUT_MS)) ?? [];
  cacheLife(matchesLife(raw.map((m) => num(m.time)), raw.some((m) => m.status === "Completed"), isPast(Number(eventKey.slice(0, 4))), Date.now()));
  const out: Record<string, MatchPrediction> = {};
  for (const m of raw) {
    const p = get(m, "pred");
    const prob = num(get(p, "red_win_prob"));
    if (typeof m.key === "string" && prob !== null) out[m.key] = { redWinProb: prob, redScore: num(get(p, "red_score")), blueScore: num(get(p, "blue_score")) };
  }
  return out;
}

/** Statbotics' pre-match prediction (win probability, scores), or null if unavailable. */
export async function sbMatchPrediction(matchKey: string): Promise<MatchPrediction | null> {
  try {
    return (await cachedEventPreds(matchKey.split("_")[0]))[matchKey] ?? null;
  } catch {
    return null;
  }
}

/**
 * The season's matches that `favorite` was surest to win, surest first, 1,000 to a page (the most it gives). Throws if Statbotics
 * doesn't respond. Not cached here: the answer is several MB, and the match records keep a few rows of it.
 */
export async function sbSurest(year: number, favorite: "red" | "blue", page: number): Promise<Odds[]> {
  const raw =
    (await fetchJson<Raw[]>("Statbotics", `${STATBOTICS_API}/matches?year=${year}&metric=epa_win_prob&ascending=${favorite === "blue"}&limit=1000&offset=${page * 1000}`, {}, 25_000)) ?? [];
  return raw.flatMap((m): Odds[] => {
    const teams = (color: string) => get(m, "alliances", color, "team_keys");
    const [red, blue] = [teams("red"), teams("blue")];
    const [redScore, blueScore, redChance] = [num(get(m, "result", "red_score")), num(get(m, "result", "blue_score")), num(get(m, "pred", "red_win_prob"))];
    if (typeof m.key !== "string" || !Array.isArray(red) || !Array.isArray(blue) || redScore === null || blueScore === null || redChance === null) return [];
    return [{ key: m.key, red, blue, redScore, blueScore, redChance }];
  });
}
