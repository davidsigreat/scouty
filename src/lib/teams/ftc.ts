import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { gql } from "@/lib/ftcscout";
import { humanize } from "@/lib/humanize";
import { currentSeasons, FTC_FIRST_SEASON, ftcSeasonTypeSuffix } from "@/lib/seasons";
import { ftcRegion, PAGE_SIZE, type ListQuery } from "./filters";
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
      stats: ({ wins: number; losses: number; ties: number } & Record<string, Record<string, number | null>>) | null;
    };
  }[];
};

/** The season with data: the current one, or the previous one right after a season starts. */
async function ftcLatestSeason(): Promise<number> {
  "use cache: remote";
  cacheLife("hours");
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
            stats { ... on ${type} { wins losses ties ${GROUPS.map((g) => `${g.id} { ${fields} }`).join(" ")} } }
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
        record: `${d.stats!.wins}-${d.stats!.losses}-${d.stats!.ties}`,
        v: Object.fromEntries(
          GROUPS.flatMap((g) => Object.entries(d.stats![g.id] ?? {}).map(([f, val]) => [`${f}${g.sortSuffix}`, typeof val === "number" ? val : null])),
        ),
      }));
    const end = offset + PAGE_SIZE;
    cacheLife("hours");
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
  const sort = catalog.stats.some((s) => s.key === q.sort) ? q.sort : catalog.defaultSort;
  const region = ftcRegion(q.country, q.state);
  const base = { season, seasons, region, sort, catalog };
  if (!region) return { ...base, page: { rows: [], offset: 0, total: null, next: null, error: null } };
  const start = Math.max(0, Math.floor(offset / PAGE_SIZE) * PAGE_SIZE);
  return { ...base, page: await cachedPage(season, region, sort, q.asc, start) };
}
