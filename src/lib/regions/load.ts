import "server-only";
import { eventsWhere, type EventRow } from "@/lib/events/list";
import { currentSeasons, ftcSeasonLabel } from "@/lib/seasons";
import { parseListQuery, type ListQuery } from "@/lib/teams/filters";
import { frcTeamsPage } from "@/lib/teams/frc";
import { ftcTeamsPage } from "@/lib/teams/ftc";
import type { ListRow } from "@/lib/teams/types";
import { inRegion, type Region } from "./list";

export type RegionTeams = { season: string; stat: string; total: number | null; rows: { n: number; name: string; city: string; value: number | null; record: string | null }[] };

/** An FTC list row is a team's result at one event, so a page holds several rows per team. */
const MAX_PAGES = 4;

const query = (f: { country: string; state: string }): ListQuery => ({ ...parseListQuery(() => null), ...f });

/** The strongest teams in a region, or everywhere (null). Null where the source can't list them. Throws if it doesn't respond. */
export async function regionTeams(r: Region | null, program: "frc" | "ftc", top: number): Promise<RegionTeams | null> {
  const filter = r ? r[program] : { country: "", state: "" };
  if (!filter) return null;
  if (program === "frc") {
    const { season, page } = await frcTeamsPage(query(filter), 0);
    if (page.error) throw new Error(page.error);
    const teams = [...page.rows];
    for (let next = page.next; next !== null && teams.length < top; ) {
      const { page: more } = await frcTeamsPage(query(filter), next);
      if (more.error) throw new Error(more.error);
      teams.push(...more.rows);
      next = more.next;
    }
    return { season: String(season), stat: "EPA", total: page.total, rows: teams.slice(0, top).map((t) => ({ n: t.n, name: t.name, city: "", value: t.v.epa, record: t.record })) };
  }
  // FTCScout lists by where the event was, so visiting teams are dropped here.
  const local = (t: ListRow) => !r?.state || t.place.endsWith(`, ${r.state}, ${r.countries[0]}`) || t.place === `${r.state}, ${r.countries[0]}`;
  const best = new Map<number, ListRow>();
  let season = 0;
  let offset: number | null = 0;
  for (let i = 0; i < MAX_PAGES && offset !== null && best.size < top; i++) {
    const res: Awaited<ReturnType<typeof ftcTeamsPage>> = await ftcTeamsPage(query(filter), offset);
    if (res.page.error) throw new Error(res.page.error);
    season = res.season;
    offset = res.page.next;
    for (const t of res.page.rows) if (local(t) && !best.has(t.n)) best.set(t.n, t);
  }
  return {
    season: ftcSeasonLabel(season),
    stat: "npOPR",
    total: null,
    rows: [...best.values()].slice(0, top).map((t) => ({ n: t.n, name: t.name, city: t.place.split(", ")[0], value: t.v.totalPointsNpOpr, record: null })),
  };
}

export type RegionEvents = { live: EventRow[]; upcoming: EventRow[]; recent: EventRow[]; upcomingCount: number };

/** The region's competitions now, next and lately. */
export async function regionEvents(r: Region, program: "frc" | "ftc"): Promise<RegionEvents> {
  const { frc, ftc, today } = await currentSeasons();
  // Next year's FRC events are announced in the fall.
  const seasons = program === "frc" ? [frc, frc + 1] : [ftc];
  const lists = await Promise.all(seasons.map((s) => eventsWhere(program, s, (state, country) => inRegion(r, state, country))));
  const all = lists.flat().filter((e) => !e.kind.noMatches);
  const upcoming = all.filter((e) => e.start.slice(0, 10) > today);
  return {
    live: all.filter((e) => e.start.slice(0, 10) <= today && today <= e.end.slice(0, 10)),
    upcoming: upcoming.slice(0, 6),
    upcomingCount: upcoming.length,
    recent: all.filter((e) => e.end.slice(0, 10) < today).reverse().slice(0, 5),
  };
}
