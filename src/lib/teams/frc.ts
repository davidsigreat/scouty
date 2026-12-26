import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { fetchJson } from "@/lib/http";
import { MEMORY_LIFE, seasonLife } from "@/lib/ftc-life";
import { currentSeasons, frcSeasonFor } from "@/lib/seasons";
import { STATBOTICS_API } from "@/lib/statbotics";
import { PAGE_SIZE, sortInView, type ListQuery } from "./filters";
import { humanize } from "@/lib/humanize";
import { RP_CUTOFFS, type Cutoffs } from "@/lib/percentile";
import type { ListRow, StatCatalog, StatDef, TeamPage } from "./types";

/** Stats Statbotics can sort team_years by: stat key -> `metric`. */
const SORT_METRIC: Record<string, string> = {
  epa: "epa",
  auto: "auto_epa",
  teleop: "teleop_epa",
  endgame: "endgame_epa",
  norm: "norm_epa",
  rp1: "rp_1_epa",
  rp2: "rp_2_epa",
  rp3: "rp_3_epa",
  winrate: "winrate",
  wins: "wins",
};

/** Breakdown fields already covered by the fixed stats. */
const COVERED = /^(total_points|auto_points|teleop_points|endgame_points|tiebreaker_points|rp_\d|.*_rp)$/;

/** Game pieces to group a season's breakdown by; other stats are grouped by part of the match. */
const PIECES: Record<number, string[]> = { 2026: ["fuel", "tower"], 2025: ["coral", "algae"] };
const PHASES: [string, string][] = [
  ["auto_", "Auto"],
  ["teleop_", "Teleop"],
  ["endgame_", "Endgame"],
];

function breakdownSections(year: number, keys: string[]): StatCatalog["breakdown"] {
  if (!keys.length) return [];
  const sections = new Map<string, string[]>([["Overall", ["epa"]]]);
  const other: string[] = [];
  for (const k of keys) {
    const piece = PIECES[year]?.find((p) => k.includes(p));
    const name = k.startsWith("total_") ? "Overall" : piece ? humanize(piece) : PHASES.find(([p]) => k.startsWith(p))?.[1];
    if (name) sections.set(name, [...(sections.get(name) ?? []), `b:${k}`]);
    else other.push(`b:${k}`);
  }
  if (other.length) sections.set("Other", other);
  return [...sections].map(([label, list]) => ({ label, keys: list }));
}

function buildCatalog(sample: Raw | undefined, year: number): StatCatalog {
  const b = (sample?.epa?.breakdown ?? {}) as Record<string, unknown>;
  // RP names for the season ("energized_rp" ...), in rp_1, rp_2, rp_3 order.
  const rpNames = Object.keys(b).filter((k) => k.endsWith("_rp"));
  const rpLabel = (i: number) => (rpNames[i] ? `${humanize(rpNames[i].replace(/_rp$/, ""))} RP` : `RP ${i + 1}`);
  const rpCount = Object.keys(b).filter((k) => /^rp_\d$/.test(k)).length;
  // Before 2016 there are no score breakdowns, so EPA has no auto/teleop/endgame parts.
  const has = (k: string) => !sample || typeof b[k] === "number";
  const stats: StatDef[] = [
    { key: "epa", label: "EPA", group: "EPA", digits: 1, sortable: true, title: "Expected Points Added (Statbotics)" },
    ...(has("auto_points") ? [{ key: "auto", label: "Auto", group: "EPA", digits: 1, sortable: true, title: "Auto EPA" }] : []),
    ...(has("teleop_points") ? [{ key: "teleop", label: "Teleop", group: "EPA", digits: 1, sortable: true, title: "Teleop EPA" }] : []),
    ...(has("endgame_points") ? [{ key: "endgame", label: "Endgame", group: "EPA", digits: 1, sortable: true, title: "Endgame EPA" }] : []),
    { key: "max", label: "Peak EPA", group: "EPA", digits: 1, sortable: false, title: "Highest EPA this season" },
    { key: "norm", label: "Norm EPA", group: "EPA", digits: 0, sortable: true, title: "EPA normalized across seasons (1500 = average)" },
    ...[0, 1, 2].slice(0, rpCount || 0).map((i) => ({
      key: `rp${i + 1}`,
      label: rpLabel(i),
      group: "Ranking points",
      digits: 2,
      sortable: true,
      title: `Expected ${rpLabel(i)} per match`,
    })),
    { key: "winrate", label: "Win %", group: "Record", digits: 1, sortable: true },
    { key: "wins", label: "Wins", group: "Record", digits: 0, sortable: true },
    ...Object.keys(b)
      .filter((k) => !COVERED.test(k) && typeof b[k] === "number")
      .map((k) => ({
        key: `b:${k}`,
        label: humanize(k),
        group: "Game breakdown (EPA)",
        digits: 1,
        sortable: false,
      })),
  ];
  const defaults = ["epa", "auto", "teleop", "endgame", "winrate"].filter((k) => stats.some((x) => x.key === k));
  const parts = stats.filter((x) => x.key.startsWith("b:")).map((x) => x.key.slice(2));
  return { stats, defaults, defaultSort: "epa", breakdown: breakdownSections(year, parts) };
}

type Rank = { rank?: number; team_count?: number };
type Raw = {
  team: number;
  name: string | null;
  country: string | null;
  state: string | null;
  district: string | null;
  epa?: {
    total_points?: number | { mean?: number };
    breakdown?: Record<string, number | undefined>;
    stats?: { max?: number };
    norm?: number;
    ranks?: { total?: Rank; country?: Rank; state?: Rank; district?: Rank };
  };
  record?: { wins?: number; losses?: number; ties?: number; count?: number; winrate?: number };
};

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null);

const topTeam = (year: number) =>
  fetchJson<Raw[]>("Statbotics", `${STATBOTICS_API}/team_years?year=${year}&metric=epa&ascending=false&limit=1`);

/** The latest season with data: the current one, or last year's early in a new season. */
export async function frcLatestSeason(): Promise<number> {
  "use cache: remote";
  cacheLife("hours");
  const { frc } = await currentSeasons();
  return (await topTeam(frc))?.[0]?.record?.count ? frc : frc - 1;
}

/** The stats a season has (its top team shows which breakdown fields exist). */
async function frcCatalog(year: number): Promise<StatCatalog> {
  "use cache: remote";
  cacheLife(seasonLife(year < frcSeasonFor(new Date())));
  return buildCatalog((await topTeam(year))?.[0], year);
}

/** Season-wide percentile cutoffs per stat key, as published by Statbotics. */
export async function frcCutoffs(year: number): Promise<Record<string, Cutoffs>> {
  "use cache: remote";
  cacheLife(seasonLife(year < frcSeasonFor(new Date())));
  const raw = await fetchJson<{ percentiles?: Record<string, Partial<Cutoffs> | null> }>("Statbotics", `${STATBOTICS_API}/year/${year}`, {}, 8000);
  const out: Record<string, Cutoffs> = { rp1: RP_CUTOFFS, rp2: RP_CUTOFFS, rp3: RP_CUTOFFS };
  const main: Record<string, string> = { total_points: "epa", auto_points: "auto", teleop_points: "teleop", endgame_points: "endgame" };
  for (const [k, c] of Object.entries(raw?.percentiles ?? {})) {
    const key = main[k] ?? (COVERED.test(k) ? null : `b:${k}`);
    if (key && c && [c.p99, c.p90, c.p75, c.p25].every((x) => typeof x === "number")) out[key] = c as Cutoffs;
  }
  return out;
}

/** Seasons Statbotics covers, newest first. There was no 2021 season. */
function frcListSeasons(latest: number): number[] {
  return Array.from({ length: latest - 2002 + 1 }, (_, i) => latest - i).filter((y) => y !== 2021);
}

/** Seasons to choose from, newest first. */
export async function frcSeasonList(): Promise<number[]> {
  return frcListSeasons(await frcLatestSeason().catch(async () => (await currentSeasons()).frc));
}

async function cachedPage(year: number, q: ListQuery, offset: number): Promise<TeamPage> {
  "use cache: remote";
  cacheTag("frc-team-list");
  const p = new URLSearchParams({
    year: String(year),
    metric: SORT_METRIC[q.sort] ?? "epa",
    ascending: String(q.asc),
    limit: String(PAGE_SIZE),
    offset: String(offset),
  });
  if (q.country) p.set("country", q.country);
  if (q.state) p.set("state", q.state);
  if (q.district) p.set("district", q.district);

  try {
    const raw = (await fetchJson<Raw[]>("Statbotics", `${STATBOTICS_API}/team_years?${p}`, {}, 8000)) ?? [];
    const ranks = raw[0]?.epa?.ranks;
    // Statbotics reports group sizes in its rank data; pick the narrowest filter in use.
    const total = q.state
      ? (ranks?.state?.team_count ?? null)
      : q.district
        ? (ranks?.district?.team_count ?? null)
        : q.country
          ? (ranks?.country?.team_count ?? null)
          : (ranks?.total?.team_count ?? null);
    const rows: ListRow[] = raw
      .filter((r) => r.record?.count) // registered but hasn't played
      .map((r) => {
        const pts = r.epa?.total_points;
        const b = r.epa?.breakdown ?? {};
        const rec = r.record!;
        const v: Record<string, number | null> = {
          epa: num(typeof pts === "object" ? pts?.mean : pts),
          auto: num(b.auto_points),
          teleop: num(b.teleop_points),
          endgame: num(b.endgame_points),
          max: num(r.epa?.stats?.max),
          norm: num(r.epa?.norm),
          rp1: num(b.rp_1),
          rp2: num(b.rp_2),
          rp3: num(b.rp_3),
          winrate: num(rec.winrate) === null ? null : Math.round(rec.winrate! * 1000) / 10,
          wins: num(rec.wins),
        };
        for (const [k, val] of Object.entries(b)) if (!COVERED.test(k)) v[`b:${k}`] = num(val);
        return {
          n: r.team,
          name: r.name ?? "",
          place: [r.state, r.country].filter(Boolean).join(", "),
          tag: (r.district ?? "").toUpperCase(),
          record: `${rec.wins ?? 0}-${rec.losses ?? 0}-${rec.ties ?? 0}`,
          v,
        };
      });
    cacheLife(seasonLife(year < frcSeasonFor(new Date())));
    return { rows, offset, total, next: raw.length === PAGE_SIZE ? offset + PAGE_SIZE : null, error: null };
  } catch (e) {
    cacheLife("seconds");
    return { rows: [], offset, total: null, next: null, error: (e as Error).message || "Statbotics didn't respond" };
  }
}

export async function frcTeamsPage(
  q: ListQuery,
  offset: number,
): Promise<{ season: number; seasons: number[]; sort: string; catalog: StatCatalog; page: TeamPage }> {
  const latest = await frcLatestSeason().catch(async () => (await currentSeasons()).frc);
  const seasons = frcListSeasons(latest);
  const season = seasons.includes(q.season) ? q.season : latest;
  const catalog = await frcCatalog(season).catch(() => buildCatalog(undefined, season));
  // Only what Statbotics filters/sorts by is part of the cache key (not the column choice).
  const sort = sortInView(SORT_METRIC[q.sort] && catalog.stats.some((s) => s.key === q.sort) ? q.sort : catalog.defaultSort, q.view, catalog);
  const key: ListQuery = { program: "", season, country: q.country, state: q.state, district: q.district, sort, asc: q.asc, cols: [], view: "" };
  const start = Math.max(0, Math.floor(offset / PAGE_SIZE) * PAGE_SIZE);
  return { season, seasons, sort, catalog, page: await cachedPage(season, key, start) };
}

/** total, auto, teleop, endgame EPA, then wins, losses, ties, then a rating for each bonus ranking point. An array because there are ~3,800 teams. */
export type FrcSeasonRow = [number | null, number | null, number | null, number | null, number, number, number, ...number[]];

/** Every team that has played in a season, by team number. */
async function frcSeasonTable(year: number): Promise<Record<number, FrcSeasonRow>> {
  "use cache: remote";
  cacheLife(seasonLife(year < frcSeasonFor(new Date())));
  const size = 1000;
  const page = (i: number) =>
    fetchJson<Raw[]>("Statbotics", `${STATBOTICS_API}/team_years?year=${year}&metric=epa&ascending=false&limit=${size}&offset=${i * size}`, {}, 12_000);
  const out: Record<number, FrcSeasonRow> = {};
  const add = (rows: Raw[]) => {
    for (const r of rows) {
      if (!r.record?.count) continue;
      const pts = r.epa?.total_points;
      const b = r.epa?.breakdown ?? {};
      out[r.team] = [
        num(typeof pts === "object" ? pts?.mean : pts),
        num(b.auto_points),
        num(b.teleop_points),
        num(b.endgame_points),
        r.record.wins ?? 0,
        r.record.losses ?? 0,
        r.record.ties ?? 0,
        ...[b.rp_1, b.rp_2, b.rp_3].filter((v) => typeof v === "number"),
      ];
    }
  };
  // About 4 pages; keep going only while they come back full.
  for (let i = 0; i < 12; i += 4) {
    const pages = await Promise.all([0, 1, 2, 3].map((n) => page(i + n)));
    pages.forEach((p) => add(p ?? []));
    if ((pages[3]?.length ?? 0) < size) break;
  }
  return out;
}

/** In memory too, because many pages read this large table. */
async function memorySeasonTable(year: number) {
  "use cache";
  cacheLife(MEMORY_LIFE);
  return frcSeasonTable(year);
}

/** The latest season teams have played in, and everyone's stats in it. */
export async function frcCurrentStats(): Promise<{ year: number; teams: Record<number, FrcSeasonRow> }> {
  const year = await frcLatestSeason();
  return { year, teams: await memorySeasonTable(year) };
}
