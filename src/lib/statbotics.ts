import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { fetchJson } from "./http";
import type { RecentMatch } from "./prep/predict";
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

const TIMEOUT_MS = 4000;

// Cached functions throw on failure, so errors are never cached: once Statbotics recovers, the next
// request picks the data up. The exported wrappers turn failures into "no data".
async function cachedTeamYear(team: number, year: number): Promise<Epa | null> {
  "use cache: remote";
  cacheLife("hours");
  cacheTag(`frc-team:${team}`);
  return parseEpa(await fetchJson<Raw>("Statbotics", `${STATBOTICS_API}/team_year/${team}/${year}`, {}, TIMEOUT_MS));
}

async function cachedEventEpas(eventKey: string): Promise<Record<number, Epa>> {
  "use cache: remote";
  cacheLife("minutes");
  cacheTag(`frc-event:${eventKey}`);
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
  try {
    return await cachedTeamYear(team, year);
  } catch {
    return null;
  }
}

/** EPA for every team at an event, keyed by team number. Empty if Statbotics is unavailable. */
export async function sbEventEpas(eventKey: string): Promise<Record<number, Epa>> {
  try {
    return await cachedEventEpas(eventKey);
  } catch {
    return {};
  }
}

async function cachedScoreSpread(year: number): Promise<number | null> {
  "use cache: remote";
  cacheLife("hours");
  return num(get(await fetchJson<Raw>("Statbotics", `${STATBOTICS_API}/year/${year}`, {}, TIMEOUT_MS), "score_sd"));
}

/** Standard deviation of a season's alliance scores, which Statbotics' win chances depend on. */
export async function sbScoreSpread(year: number): Promise<number | null> {
  try {
    return await cachedScoreSpread(year);
  } catch {
    return null;
  }
}

async function cachedRecent(team: number, year: number): Promise<RecentMatch[]> {
  "use cache: remote";
  cacheLife("hours");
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
  try {
    return await cachedRecent(team, year);
  } catch {
    return [];
  }
}

export type MatchPrediction = { redWinProb: number; redScore: number | null; blueScore: number | null };

async function cachedMatchPred(matchKey: string): Promise<MatchPrediction | null> {
  "use cache: remote";
  cacheLife("hours");
  cacheTag(`frc-event:${matchKey.split("_")[0]}`);
  const raw = await fetchJson<Raw>("Statbotics", `${STATBOTICS_API}/match/${matchKey}`, {}, TIMEOUT_MS);
  const p = get(raw, "pred");
  const prob = num(get(p, "red_win_prob"));
  if (prob === null) return null;
  return { redWinProb: prob, redScore: num(get(p, "red_score")), blueScore: num(get(p, "blue_score")) };
}

/** Statbotics' pre-match prediction (win probability, scores), or null if unavailable. */
export async function sbMatchPrediction(matchKey: string): Promise<MatchPrediction | null> {
  try {
    return await cachedMatchPred(matchKey);
  } catch {
    return null;
  }
}
