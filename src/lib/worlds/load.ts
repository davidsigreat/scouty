import "server-only";
import { cacheLife } from "next/cache";
import { place } from "@/lib/format";
import { LIST_LIFE, MEMORY_LIFE, seasonLife, type Life } from "@/lib/ftc-life";
import { FTC_SLOTS_FIRST, FTC_WORLDS_CODE, FTC_WORLDS_FIRST, ftcAdvancement, ftcAllocations, ftcSettledAdvancement, ftcWorldsSources, hasFtcKey, MissingFtcKeyError } from "@/lib/ftc-official";
import { ftcEvents, ftcEventTeamNumbers } from "@/lib/ftc-first";
import { ftcAllTeams } from "@/lib/ftcscout";
import { currentSeasons, ftcSeasonFor, frcSeasonFor } from "@/lib/seasons";
import { hasTbaKey, MissingTbaKeyError, tbaDistrictAdvancement, tbaDistricts, tbaEvents, tbaRegionalAdvancement, tbaSeasonTeams } from "@/lib/tba";
import { frcSeason, ftcFromSlots, ftcFromSources, type FtcAdvancement, type Program, type WorldsSeason } from "./build";

/** The Blue Alliance has how regional teams qualified from this year on. */
const FRC_WORLDS_FIRST = 2025;

const MINUTE = 60;
/** While a championship is on or just over. Spots are only posted at the end, so this needn't be by the minute. */
const ACTIVE: Life = { stale: 5 * MINUTE, revalidate: 10 * MINUTE, expire: 6 * 60 * MINUTE };
/** Something didn't load: keep the rest, and try again soon. */
const PARTIAL: Life = { stale: MINUTE, revalidate: MINUTE, expire: 60 * MINUTE };

const DAY_MS = 86_400_000;
/** Days after a championship when its list can still change. */
const RECENT = 14;
const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Runs `job` on every item, a few at a time, to go easy on the source. */
export async function pooled<T, R>(items: T[], size: number, job: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await job(items[i]);
      }
    }),
  );
  return out;
}

async function ftcWorlds(season: number): Promise<WorldsSeason> {
  "use cache: remote";
  const now = Date.now();
  const today = dayOf(now);
  const past = season < ftcSeasonFor(new Date(now));
  // Only for the teams' names and places.
  const [list, all] = await Promise.all([ftcEvents(season), ftcAllTeams().catch(() => null)]);
  const teams = new Map((all ?? []).map((t) => [t.number, t]));
  const lookup = (n: number) => teams.get(n);
  const events = new Map(list.map((e) => [e.code, { ...e, where: place(e.city, e.state, e.country) }]));
  const worlds = events.get(FTC_WORLDS_CODE)?.start ?? null;

  if (season < FTC_SLOTS_FIRST) {
    const sources = await ftcWorldsSources(season);
    cacheLife(all ? seasonLife(true) : PARTIAL);
    return ftcFromSources({ season, sources, events, lookup, worlds });
  }

  const begun = worlds !== null && worlds.slice(0, 10) <= today;
  const [allocations, attended] = await Promise.all([ftcAllocations(season), begun ? ftcEventTeamNumbers(season, FTC_WORLDS_CODE) : null]);
  const settledBefore = dayOf(now - RECENT * DAY_MS);
  // Nothing is posted before an event starts, so later ones aren't asked for.
  const started = allocations.filter((a) => a.reserved > 0 && (events.get(a.code)?.start.slice(0, 10) ?? "") <= today);
  const lists = await pooled(started, 6, async ({ code }): Promise<[string, FtcAdvancement]> => {
    const ev = events.get(code);
    const ask = ev && ev.end.slice(0, 10) < settledBefore ? ftcSettledAdvancement(season, code, ev.start, ev.end) : ftcAdvancement(season, code);
    return [code, await ask.catch(() => "error" as const)];
  });
  // Nothing answered: better an error than a list that says nobody qualified.
  if (lists.length && lists.every(([, l]) => l === "error")) throw new Error("FIRST: advancement lists didn't load");

  const active = started.some((a) => (events.get(a.code)?.end.slice(0, 10) ?? today) >= settledBefore);
  cacheLife(!all || lists.some(([, l]) => l === "error") ? PARTIAL : past ? seasonLife(true) : active ? ACTIVE : LIST_LIFE);
  return ftcFromSlots({ season, allocations, events, advancement: new Map(lists), lookup, attended: attended?.length ? new Set(attended) : null, worlds, today });
}

async function frcWorlds(year: number): Promise<WorldsSeason> {
  "use cache: remote";
  const [regional, districts, list, all] = await Promise.all([tbaRegionalAdvancement(year), tbaDistricts(year), tbaEvents(year), tbaSeasonTeams(year)]);
  const advancement = await Promise.all(districts.map((d) => tbaDistrictAdvancement(d.key)));
  const teams = new Map(all.map((t) => [t.n, t]));
  cacheLife(year < frcSeasonFor(new Date()) ? seasonLife(true) : LIST_LIFE);
  return frcSeason({
    regional,
    districts: districts.map((d, i) => ({ key: d.key, name: d.display_name, advancement: advancement[i] })),
    events: list.map((e) => ({
      key: e.key,
      name: e.name,
      start: e.start_date,
      end: e.end_date,
      where: place(e.city, e.state_prov, e.country),
      state: e.state_prov,
      country: e.country,
      type: e.event_type,
      district: e.district?.key ?? null,
    })),
    lookup: (n) => teams.get(n),
    // Divisions (3) play before the finals (4).
    worlds: list.filter((e) => e.event_type === 3 || e.event_type === 4).map((e) => e.start_date).sort()[0] ?? null,
  });
}

/** Seasons with a list, newest first. FRC by year, FTC by first year. */
export async function worldsSeasons(program: Program): Promise<number[]> {
  const now = await currentSeasons();
  const first = program === "frc" ? FRC_WORLDS_FIRST : FTC_WORLDS_FIRST;
  return Array.from({ length: Math.max(0, now[program] - first + 1) }, (_, i) => now[program] - i);
}

/** In memory too: every team page looks its team up in this large list. */
async function memoryWorlds(program: Program, season: number): Promise<WorldsSeason> {
  "use cache";
  cacheLife(MEMORY_LIFE);
  return program === "frc" ? frcWorlds(season) : ftcWorlds(season);
}

/** Who earned a Worlds spot in a season, or null for seasons without a list. */
export async function loadWorlds(program: Program, season: number): Promise<WorldsSeason | null> {
  if (!(await worldsSeasons(program)).includes(season)) return null;
  // Checked out here because errors lose their type inside "use cache".
  if (program === "frc" && !hasTbaKey()) throw new MissingTbaKeyError();
  if (program === "ftc" && !hasFtcKey()) throw new MissingFtcKeyError();
  return memoryWorlds(program, season);
}
