import "server-only";
import { ftcEvents } from "@/lib/ftc-first";
import { place } from "@/lib/format";
import { currentSeasons, FTC_FIRST_SEASON } from "@/lib/seasons";
import { tbaEvents } from "@/lib/tba";
import { defaultEventSeason, filterOptions, byWeek, monthLabel, schoolYearOf, matches, regionsOf, type Choice, type EventFilters, type EventRow, type IndexedEvent, type Program } from "./filters";
import { frcEventKind, ftcEventKind } from "./kind";
import { byGroup, seasonWeeks, type SeasonGroup } from "./weeks";

export type { EventRow } from "./filters";
/** A month of the list, or a season week, the offseason and so on. */
export type GroupInfo = { key: string; label: string; count: number };
export type EventPage = { rows: EventRow[]; next: number | null; total: number };

export const EVENT_PAGE_SIZE = 30;

const FTC_HIDDEN = new Set(["VolunteerSignup", "Workshop"]);

const byDate = (a: EventRow, b: EventRow) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name);

/** An FRC year's or FTC season's events in the places `keep` accepts, sorted by date. The upstream list is fetched once and cached. */
export async function eventsWhere(program: Program, season: number, keep: (state: string | null, country: string | null) => boolean): Promise<IndexedEvent[]> {
  const known = new Map<string, Choice[]>();
  const regions = (state: string | null, country: string | null) => {
    const key = `${state}|${country}`;
    if (!known.has(key)) known.set(key, regionsOf(state, country));
    return known.get(key)!;
  };
  const rows: IndexedEvent[] =
    program === "frc"
      ? (await tbaEvents(season)).filter((e) => keep(e.state_prov, e.country)).map((e) => ({
          program,
          href: `/frc/event/${e.key}`,
          code: e.key.slice(4),
          name: e.name,
          start: e.start_date,
          end: e.end_date,
          where: place(e.city, e.state_prov, e.country),
          kind: frcEventKind(e.event_type),
          remote: false,
          week: typeof e.week === "number" ? e.week + 1 : undefined,
          regions: regions(e.state_prov, e.country),
        }))
      : (await ftcEvents(season))
          .filter((e) => !FTC_HIDDEN.has(e.type) && keep(e.state, e.country))
          .map((e) => ({
            program,
            href: `/ftc/event/${e.season}/${e.code}`,
            code: e.code,
            name: e.name,
            start: e.start,
            end: e.end,
            where: place(e.city, e.state, e.country),
            kind: ftcEventKind(e.type, e.name),
            remote: e.remote,
            regions: regions(e.state, e.country),
          }));
  return rows.sort(byDate);
}

/**
 * The events of one season, and which program's list couldn't load. `current` is the season the
 * list opens on, which also keeps the FRC events announced past its end.
 */
async function seasonEvents(program: "" | Program, season: number, current: number) {
  const all = () => true;
  // FRC alone lists a whole FRC year, offseason included. Next to FTC it goes by date instead, so
  // the fall's FRC offseason events show with the FTC events of the same weeks.
  const frcByDate = async () => {
    const years = await Promise.all([eventsWhere("frc", season, all), eventsWhere("frc", season + 1, all)]);
    return years.flat().filter((e) => {
      const s = schoolYearOf(e.start);
      return s === season || (season === current && s > season);
    });
  };
  const jobs: [Program, Promise<IndexedEvent[]>][] = [];
  if (program === "frc") jobs.push(["frc", eventsWhere("frc", season + 1, all)]); // the FRC year is the season's second
  if (program === "") jobs.push(["frc", frcByDate()]);
  if (program !== "frc" && season >= FTC_FIRST_SEASON) jobs.push(["ftc", eventsWhere("ftc", season, all)]);
  const done = await Promise.allSettled(jobs.map(([, job]) => job));
  const failed = jobs.filter((_, i) => done[i].status === "rejected").map(([p]) => p);
  // With nothing to show, report the error itself.
  if (jobs.length && failed.length === jobs.length) throw (done[0] as PromiseRejectedResult).reason;
  return { events: done.flatMap((d) => (d.status === "fulfilled" ? d.value : [])).sort(byDate), failed };
}

/** How the list is split up, and the events that match in that order. `events` is the whole season. */
function grouped(events: IndexedEvent[], f: EventFilters, today: string) {
  const list = events.filter((e) => matches(e, f, today));
  if (!byWeek(f)) {
    const month = (e: IndexedEvent): SeasonGroup => {
      const key = e.start.slice(0, 7);
      return { key, label: monthLabel(key), from: `${key}-01`, to: `${key}-31` };
    };
    return { list, of: month };
  }
  const weeks = seasonWeeks(f.program as Program, events);
  const of = (e: IndexedEvent) => weeks.groups.get(weeks.of(e))!;
  return { list: list.map((e) => ({ ...e, group: of(e).label })).sort((a, b) => byGroup(weeks.of(a), weeks.of(b)) || byDate(a, b)), of };
}

function pageOf(list: IndexedEvent[], offset: number): EventPage {
  const end = offset + EVENT_PAGE_SIZE;
  return {
    // Leave out what only the filters use.
    rows: list.slice(offset, end).map(({ program, href, code, name, start, end, where, kind, remote, group }) => ({ program, href, code, name, start, end, where, kind, remote, group })),
    next: end < list.length ? end : null,
    total: list.length,
  };
}

/** One page of matching events, in one group (see grouped) or all of them (""). */
export async function eventsPage(f: EventFilters, group: string, offset: number): Promise<EventPage> {
  const { today, ...current } = await currentSeasons();
  const now = defaultEventSeason(f.program, current);
  const { events, failed } = await seasonEvents(f.program, f.season || now, now);
  // Offsets count both programs' events, so a page with one missing would skip or repeat some.
  if (failed.length) throw new Error(`${failed[0].toUpperCase()} events couldn't load`);
  const { list, of } = grouped(events, f, today);
  return pageOf(group ? list.filter((e) => of(e).key === group) : list, offset);
}

/**
 * What the events page renders up front: the filter choices, the months or weeks with matches, and the
 * first page of the one that starts open (the current one, else the next one with events; none for
 * past seasons). Searches and short lists skip the groups: `flat` is their first page.
 */
export async function eventsView(f: EventFilters) {
  const { today, ...seasons } = await currentSeasons();
  const current = defaultEventSeason(f.program, seasons);
  const season = f.season || current;
  const { events, failed } = await seasonEvents(f.program, season, current);
  const { list, ...grouping } = grouped(events, f, today);
  const groups = new Map<string, GroupInfo & { from: string; to: string }>();
  for (const e of list) {
    const g = grouping.of(e);
    const seen = groups.get(g.key);
    if (seen) seen.count++;
    else groups.set(g.key, { ...g, count: 1 });
  }
  const all = [...groups.values()];
  const openGroup = season < current ? null : ((f.status === "past" ? all.at(-1) : (all.find((g) => g.from <= today && today <= g.to) ?? all.find((g) => g.from > today)))?.key ?? null);
  const flat = f.q !== "" || list.length <= EVENT_PAGE_SIZE;
  return {
    today,
    failed,
    total: list.length,
    options: filterOptions(events, f, today),
    groups: flat ? [] : all.map(({ key, label, count }) => ({ key, label, count })),
    openGroup,
    openPage: !flat && openGroup ? pageOf(list.filter((e) => grouping.of(e).key === openGroup), 0) : null,
    flat: flat ? pageOf(list, 0) : null,
  };
}
