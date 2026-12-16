import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { LIST_LIFE, seasonLife } from "@/lib/ftc-life";
import { gql } from "@/lib/ftcscout";
import { humanize } from "@/lib/humanize";
import { currentSeasons, FTC_FIRST_SEASON, ftcSeasonFor, ftcSeasonTypeSuffix } from "@/lib/seasons";
import { ftcRegion, PAGE_SIZE, sortInView, type ListQuery } from "./filters";
import type { Cutoffs } from "@/lib/percentile";
import type { ListRow, StatCatalog, StatDef, TeamPage } from "./types";

/** Stat groups FTCScout keeps per team-event; the sort key is `${field}${Group}`, e.g. "autoPointsOpr". */
const GROUPS = [
  { id: "opr", sortSuffix: "Opr", label: "OPR", digits: 1 },
  { id: "avg", sortSuffix: "Avg", label: "Average", digits: 1 },
  { id: "max", sortSuffix: "Max", label: "Max", digits: 0 },
  { id: "min", sortSuffix: "Min", label: "Min", digits: 0 },
] as const;

const SHORT: Record<string, string> = { totalPointsNp: "NP", totalPoints: "Total", autoPoints: "Auto", dcPoints: "TeleOp" };
/** Show the overall scores first, then the season's game-specific parts. */
const FIRST = ["totalPointsNp", "autoPoints", "dcPoints", "totalPoints"];

function statLabel(field: string, group: (typeof GROUPS)[number]): string {
  if (field === "totalPointsNp" && group.id === "opr") return "npOPR";
  const name = SHORT[field] ?? humanize(field);
  return group.id === "opr" ? `${name} OPR` : `${group.id === "avg" ? "Avg" : group.label} ${name}`;
}

/** The stat fields of this season's TeamEventStats groups (they change with every game). */
async function ftcStatFields(season: number): Promise<string[]> {
  "use cache: remote";
  cacheLife("days");
  const data = await gql<{ __type: { fields: { name: string }[] } | null }>(
    `query($n: String!) { __type(name: $n) { fields { name } } }`,
    { n: `TeamEventStats${season}${ftcSeasonTypeSuffix(season)}Group` },
  );
  const fields = (data.__type?.fields ?? []).map((f) => f.name);
  return [...FIRST.filter((f) => fields.includes(f)), ...fields.filter((f) => !FIRST.includes(f))];
}

/** Scoring parts worth a Breakdown column: no penalties, ranking points or per-robot repeats. */
const NOT_A_PART = /Committed|ByOpp|Individual|Combined|Rp$|^totalPoints$/;
const PHASES: [string, string][] = [
  ["auto", "Auto"],
  ["dc", "TeleOp"],
  ["eg", "Endgame"],
];
const OVERALL_NAME: Record<string, string> = { totalPointsNp: "npOPR", autoPoints: "Auto", dcPoints: "TeleOp", egPoints: "Endgame" };
const OVERALL = ["totalPointsNp", "autoPoints", "dcPoints", "egPoints"];

function breakdownSections(fields: string[]): StatCatalog["breakdown"] {
  const parts = fields.filter((f) => !NOT_A_PART.test(f) && !OVERALL.includes(f));
  if (!parts.length) return [];
  const phase = (f: string) => PHASES.find(([p]) => f.startsWith(p))?.[1] ?? "Other";
  return [
    { label: "Overall", list: OVERALL.filter((f) => fields.includes(f)) },
    ...["Auto", "TeleOp", "Endgame", "Other"].map((label) => ({ label, list: parts.filter((f) => phase(f) === label) })),
  ]
    .filter((s) => s.list.length)
    .map((s) => ({
      label: s.label,
      keys: s.list.map((f) => `${f}Opr`),
      names: s.list.map((f) => (s.label === "Overall" ? (OVERALL_NAME[f] ?? humanize(f)) : humanize(f.replace(/^(auto|dc|eg)(?=[A-Z])/, "").replace(/Points$/, "")))),
    }));
}

function buildCatalog(fields: string[]): StatCatalog {
  const stats: StatDef[] = GROUPS.flatMap((g) =>
    fields.map((f) => ({
      key: `${f}${g.sortSuffix}`,
      label: statLabel(f, g),
      group: g.label,
      digits: /Rp$/.test(f) ? 2 : g.digits,
      sortable: true,
      title: `${g.label === "OPR" ? "OPR" : g.label} of ${humanize(f)} at the event`,
    })),
  );
  return {
    stats,
    defaults: ["totalPointsNpOpr", "autoPointsOpr", "dcPointsOpr", "totalPointsNpAvg", "totalPointsNpMax"],
    defaultSort: "totalPointsNpOpr",
    breakdown: breakdownSections(fields),
  };
}

type Raw = {
  count: number;
  data: {
    data: {
      teamNumber: number;
      eventCode: string;
      event: { name: string };
      team: { name: string; location: { city: string | null; state: string | null; country: string | null } };
      stats: Record<string, Record<string, number | null>> | null;
    };
  }[];
};

/** The season with data: the current one, or the previous one right after a season starts. */
async function ftcLatestSeason(): Promise<number> {
  "use cache: remote";
  cacheLife(LIST_LIFE);
  const { ftc } = await currentSeasons();
  const { activeTeamsCount } = await gql<{ activeTeamsCount: number }>(
    `query($season: Int!) { activeTeamsCount(season: $season) }`,
    { season: ftc },
  );
  return activeTeamsCount < 100 ? ftc - 1 : ftc;
}

/**
 * One page of FTCScout's team-event records (each row is a team's result at one event), sorted and
 * paged by FTCScout. A team can appear once per event; the table keeps each team's first (best) row.
 * The region filter is the event's region. Remote events (2020-22) are scored differently, so only
 * in-person ones are listed, like on the rest of the site.
 *
 * (teamsSearch + quickStats would give one row per team, but FTCScout computes those stats per team
 * in parallel and runs out of database connections beyond a handful of teams.)
 */
async function cachedPage(season: number, region: string, sort: string, asc: boolean, offset: number): Promise<TeamPage> {
  "use cache: remote";
  cacheTag("ftc-team-list");
  try {
    const fields = (await ftcStatFields(season)).join(" ");
    const type = `TeamEventStats${season}${ftcSeasonTypeSuffix(season)}`;
    const { tepRecords } = await gql<{ tepRecords: Raw }>(
      `query($season: Int!, $region: RegionOption!, $sortBy: String!, $dir: SortDir!, $skip: Int!, $take: Int!) {
        tepRecords(season: $season, region: $region, remote: Trad, sortBy: $sortBy, sortDir: $dir, skip: $skip, take: $take) {
          count
          data { data {
            teamNumber eventCode event { name }
            team { name location { city state country } }
            stats { ... on ${type} { ${GROUPS.map((g) => `${g.id} { ${fields} }`).join(" ")} } }
          } }
        }
      }`,
      { season, region, sortBy: sort, dir: asc ? "Asc" : "Desc", skip: offset, take: PAGE_SIZE },
    );
    const rows: ListRow[] = tepRecords.data
      .map((r) => r.data)
      .filter((d) => d.stats)
      .map((d) => ({
        n: d.teamNumber,
        name: d.team.name,
        place: [d.team.location.city, d.team.location.state, d.team.location.country].filter(Boolean).join(", "),
        tag: "",
        sub: { label: d.event.name, href: `/ftc/event/${season}/${d.eventCode}` },
        record: null, // the season record is loaded separately, see ftc-record.ts
        v: Object.fromEntries(
          GROUPS.flatMap((g) => Object.entries(d.stats![g.id] ?? {}).map(([f, val]) => [`${f}${g.sortSuffix}`, typeof val === "number" ? Math.round(val * 1000) / 1000 : null])), // full precision doubles the page's size
        ),
      }));
    const end = offset + PAGE_SIZE;
    cacheLife(seasonLife(season < ftcSeasonFor(new Date())));
    return { rows, offset, total: null, next: end < tepRecords.count ? end : null, error: null };
  } catch (e) {
    cacheLife("seconds");
    return { rows: [], offset, total: null, next: null, error: (e as Error).message || "FTCScout didn't respond" };
  }
}

export async function ftcTeamsPage(
  q: ListQuery,
  offset: number,
): Promise<{ season: number; seasons: number[]; region: string | null; sort: string; catalog: StatCatalog; page: TeamPage }> {
  const latest = await ftcLatestSeason().catch(async () => (await currentSeasons()).ftc);
  const seasons = Array.from({ length: latest - FTC_FIRST_SEASON + 1 }, (_, i) => latest - i);
  const season = seasons.includes(q.season) ? q.season : latest;
  const catalog = buildCatalog(await ftcStatFields(season).catch(() => FIRST));
  const sort = sortInView(catalog.stats.some((s) => s.key === q.sort) ? q.sort : catalog.defaultSort, q.view, catalog);
  const region = ftcRegion(q.country, q.state);
  const base = { season, seasons, region, sort, catalog };
  if (!region) return { ...base, page: { rows: [], offset: 0, total: null, next: null, error: null } };
  const start = Math.max(0, Math.floor(offset / PAGE_SIZE) * PAGE_SIZE);
  return { ...base, page: await cachedPage(season, region, sort, q.asc, start) };
}

/** Seasons to choose from, newest first. */
export async function ftcSeasonList(): Promise<number[]> {
  const latest = await ftcLatestSeason().catch(async () => (await currentSeasons()).ftc);
  return Array.from({ length: latest - FTC_FIRST_SEASON + 1 }, (_, i) => latest - i);
}

/** How far down the sorted list each cutoff sits. */
const CUTS = { p99: 0.01, p90: 0.1, p75: 0.25, p25: 0.75 } as const;

async function resultCount(season: number): Promise<number> {
  "use cache: remote";
  cacheLife("days");
  const d = await gql<{ tepRecords: { count: number } }>(
    `query($season: Int!) {
      tepRecords(season: $season, region: All, remote: Trad, sortBy: "totalPointsNpOpr", sortDir: Desc, skip: 0, take: 1) { count }
    }`,
    { season },
  );
  return d.tepRecords.count;
}

/** Cutoffs for a few stats, read from FTCScout's sorted list at the right positions. */
async function cutoffsFor(season: number, keys: string[]): Promise<Record<string, Cutoffs>> {
  "use cache: remote";
  cacheLife("days");
  const count = await resultCount(season);
  if (count < 100) return {};
  const type = `TeamEventStats${season}${ftcSeasonTypeSuffix(season)}`;
  const stats = keys.map((key) => {
    const g = GROUPS.find((x) => key.endsWith(x.sortSuffix))!;
    return { key, group: g.id, field: key.slice(0, -g.sortSuffix.length) };
  });
  const parts = stats.flatMap((s, i) =>
    Object.entries(CUTS).map(
      ([p, share]) =>
        `s${i}_${p}: tepRecords(season: $season, region: All, remote: Trad, sortBy: "${s.key}", sortDir: Desc, skip: ${Math.floor(count * share)}, take: 1) {
          data { data { stats { ... on ${type} { g: ${s.group} { v: ${s.field} } } } } }
        }`,
    ),
  );
  type Cell = { data: { data: { stats: { g?: { v: number | null } } | null } }[] };
  const d = await gql<Record<string, Cell>>(`query($season: Int!) { ${parts.join(" ")} }`, { season });
  const out: Record<string, Cutoffs> = {};
  stats.forEach((s, i) => {
    const at = (p: string) => d[`s${i}_${p}`]?.data[0]?.data.stats?.g?.v;
    const c = { p99: at("p99"), p90: at("p90"), p75: at("p75"), p25: at("p25") };
    if (Object.values(c).every((v) => typeof v === "number")) out[s.key] = c as Cutoffs;
  });
  return out;
}

/**
 * Percentile cutoffs among all of a season's in-person event results, for the default columns or
 * the Breakdown view. Reads a few stats at a time to go easy on FTCScout.
 */
export async function ftcCutoffs(season: number, breakdown: boolean): Promise<Record<string, Cutoffs>> {
  if (season < FTC_FIRST_SEASON || season > (await currentSeasons()).ftc) return {};
  const catalog = buildCatalog(await ftcStatFields(season));
  const known = new Set(catalog.stats.map((s) => s.key));
  const keys = (breakdown ? catalog.breakdown.flatMap((s) => s.keys) : catalog.defaults).filter((k) => known.has(k));
  const out: Record<string, Cutoffs> = {};
  for (let i = 0; i < keys.length; i += 5) Object.assign(out, await cutoffsFor(season, keys.slice(i, i + 5)));
  return out;
}
