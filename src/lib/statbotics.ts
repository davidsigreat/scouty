import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { fetchJson } from "./http";

/**
 * Statbotics (https://www.statbotics.io) — FRC EPA ratings, no key.
 * The API publishes no response schemas, so every field is read defensively,
 * and failures return null: Statbotics is optional, pages must work without it.
 */
const BASE = "https://api.statbotics.io/v3";

export type Epa = {
  total: number | null;
  auto: number | null;
  teleop: number | null;
  endgame: number | null;
  rank: number | null;
  teamCount: number | null;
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
  const meanOr = (v: unknown) => num(get(v, "mean")) ?? num(v);
  return {
    total: meanOr(get(epa, "total_points")),
    auto: num(get(epa, "breakdown", "auto_points")),
    teleop: num(get(epa, "breakdown", "teleop_points")),
    endgame: num(get(epa, "breakdown", "endgame_points")),
    rank: num(get(epa, "ranks", "total", "rank")),
    teamCount: num(get(epa, "ranks", "total", "team_count")),
  };
}

const TIMEOUT_MS = 2500;

// Cached functions throw on failure, so errors are never cached: once Statbotics recovers, the next
// request picks the data up. The exported wrappers turn failures into "no data".
async function cachedTeamYear(team: number, year: number): Promise<Epa | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(`frc-team:${team}`);
  return parseEpa(await fetchJson<Raw>("Statbotics", `${BASE}/team_year/${team}/${year}`, {}, TIMEOUT_MS));
}

async function cachedEventEpas(eventKey: string): Promise<Record<number, Epa>> {
  "use cache";
  cacheLife("minutes");
  cacheTag(`frc-event:${eventKey}`);
  const rows =
    (await fetchJson<Raw[]>("Statbotics", `${BASE}/team_events?event=${eventKey}&limit=100`, {}, TIMEOUT_MS)) ?? [];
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
