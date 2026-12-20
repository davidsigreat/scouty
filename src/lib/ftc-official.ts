import "server-only";
import { cacheLife } from "next/cache";
import { eventLife } from "./ftc-life";
import { fetchJson } from "./http";
import type { FtcAdvSlot } from "./worlds/build";

/**
 * FIRST's own FTC Events API (https://ftc-events.firstinspires.org/api-docs), used only for who advances
 * to Worlds, which FTCScout doesn't have. Needs a free username and key. Never sent to the browser:
 * FIRST blocks keys that are made public.
 */
const BASE = "https://ftc-api.firstinspires.org/v2.0";

export class MissingFtcKeyError extends Error {
  constructor() {
    super("FTC_API_KEY is not set");
  }
}

export const hasFtcKey = () => Boolean(process.env.FTC_API_USERNAME && process.env.FTC_API_KEY);

function official<T>(path: string): Promise<T | null> {
  if (!hasFtcKey()) throw new MissingFtcKeyError();
  const token = Buffer.from(`${process.env.FTC_API_USERNAME}:${process.env.FTC_API_KEY}`).toString("base64");
  return fetchJson<T>("FIRST", `${BASE}${path}`, { Authorization: `Basic ${token}` });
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

/** Everyone who advanced to Worlds and from where, up to 2024–25. FIRST refuses this for later seasons. */
export async function ftcWorldsSources(season: number): Promise<{ from: string | null; slots: FtcAdvSlot[] }[]> {
  const raw = (await official<{ advancedFrom: string | null; advancement: RawSlot[] | null }[]>(`/${season}/advancement/${FTC_WORLDS_CODE}/source?includeDeclines=true`)) ?? [];
  return raw.map((s) => ({ from: s.advancedFrom, slots: (s.advancement ?? []).map(slim) }));
}
