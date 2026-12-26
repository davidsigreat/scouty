import "server-only";
import { cacheLife } from "next/cache";
import { eventLife } from "./ftc-life";
import { firstClient } from "./first-api";
import { POINTS_FIRST, type Advancement, type RawPoints } from "./event/advancement";
import type { FtcAdvSlot } from "./worlds/build";

/**
 * FIRST's own FTC Events API (https://ftc-events.firstinspires.org/api-docs): the source of all FTC
 * data but OPR and world rankings (see ftc-first.ts). Here: the client, and who advances from any
 * event. Needs a free username and key. Never sent to the browser: FIRST blocks keys that are made public.
 */
const BASE = "https://ftc-api.firstinspires.org/v2.0";

export class MissingFtcKeyError extends Error {
  constructor() {
    super("FTC_API_KEY is not set");
  }
}

export const hasFtcKey = () => Boolean(process.env.FTC_API_USERNAME && process.env.FTC_API_KEY);

const ask = firstClient("FIRST", BASE, () => `${process.env.FTC_API_USERNAME}:${process.env.FTC_API_KEY}`);

/** Asks FIRST for JSON. Null if there's no such team or event. */
export async function official<T>(path: string): Promise<T | null> {
  if (!hasFtcKey()) throw new MissingFtcKeyError();
  return ask<T>(path);
}

/** The earliest season FIRST lists who advanced to Worlds for. */
export const FTC_WORLDS_FIRST = 2022;
/** From this season each championship has a set number of Worlds spots, given out by points. */
export const FTC_SLOTS_FIRST = 2025;
export const FTC_WORLDS_CODE = "FTCCMP1";

/** Worlds spots by championship, 2025–26 on. */
export async function ftcAllocations(season: number): Promise<{ code: string; reserved: number }[]> {
  const raw = (await official<{ rcmpEventCode: string | null; fcmpReserved: number }[]>(`/${season}/advancement`)) ?? [];
  return raw.flatMap((r) => (r.rcmpEventCode ? [{ code: r.rcmpEventCode, reserved: r.fcmpReserved }] : []));
}

type RawSlot = FtcAdvSlot & Record<string, unknown>;
const slim = ({ team, slot, criteria, declined, status }: RawSlot): FtcAdvSlot => ({ team, slot, criteria, declined, status });

/** Who advanced from a championship, in order. Null before it's posted. */
export async function ftcAdvancement(season: number, code: string): Promise<FtcAdvSlot[] | null> {
  const raw = await official<{ advancement: RawSlot[] | null }>(`/${season}/advancement/${code}?excludeSkipped=true`);
  return raw?.advancement?.map(slim) ?? null;
}

/** The same for a championship that's long over, saved so a refresh of the season doesn't ask for it again. */
export async function ftcSettledAdvancement(season: number, code: string, start: string, end: string): Promise<FtcAdvSlot[] | null> {
  "use cache: remote";
  const list = await ftcAdvancement(season, code);
  cacheLife(eventLife({ start, end }, Boolean(list?.length), Date.now()));
  return list;
}

/**
 * How teams advance from any event: where to, how many, everyone's points (2025–26 on) and who advanced.
 * Points are posted when an event ends, so even a live event is asked about only every few minutes.
 */
async function cachedEventAdvancement(season: number, code: string, start: string, end: string): Promise<Advancement> {
  "use cache: remote";
  const [raw, points] = await Promise.all([
    official<{ advancesTo: string | null; slots: number; fcmpReserved: number; advancement: RawSlot[] | null }>(`/${season}/advancement/${code}`),
    season >= POINTS_FIRST ? official<RawPoints[]>(`/${season}/advancement/${code}/points`) : null,
  ]);
  const line = raw?.advancement?.map(slim) ?? [];
  const life = eventLife({ start, end }, line.length > 0, Date.now());
  cacheLife({ ...life, revalidate: Math.max(life.revalidate, 5 * 60) });
  return {
    // FIRST writes "/dev/null" for events that send nobody on, such as a championship's divisions.
    to: raw?.advancesTo && raw.advancesTo !== "/dev/null" ? raw.advancesTo : null,
    slots: raw?.slots ?? 0,
    reserved: raw?.fcmpReserved ?? 0,
    line,
    points: points?.map(({ team, points }) => ({ team, points: points.slice(0, 5) })) ?? [],
  };
}

export async function ftcEventAdvancement(season: number, code: string, start: string, end: string): Promise<Advancement> {
  // Checked out here because errors lose their type inside "use cache".
  if (!hasFtcKey()) throw new MissingFtcKeyError();
  return cachedEventAdvancement(season, code, start, end);
}

/** Everyone who advanced to Worlds and from where, up to 2024–25. FIRST refuses this for later seasons. */
export async function ftcWorldsSources(season: number): Promise<{ from: string | null; slots: FtcAdvSlot[] }[]> {
  const raw = (await official<{ advancedFrom: string | null; advancement: RawSlot[] | null }[]>(`/${season}/advancement/${FTC_WORLDS_CODE}/source?includeDeclines=true`)) ?? [];
  return raw.map((s) => ({ from: s.advancedFrom, slots: (s.advancement ?? []).map(slim) }));
}
