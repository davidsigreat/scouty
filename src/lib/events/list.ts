import "server-only";
import { ftcEvents } from "@/lib/ftcscout";
import { place } from "@/lib/format";
import { currentSeasons, FTC_FIRST_SEASON } from "@/lib/seasons";
import { tbaEvents } from "@/lib/tba";
import { filterOptions, frcEventSeason, matches, regionsOf, type Choice, type EventFilters, type EventRow, type IndexedEvent, type Program } from "./filters";
import { frcEventKind, ftcEventKind } from "./kind";

export type { EventRow } from "./filters";
export type MonthInfo = { key: string; label: string; count: number };
export type EventPage = { rows: EventRow[]; next: number | null; total: number };

export const EVENT_PAGE_SIZE = 30;

const FTC_HIDDEN = new Set(["VolunteerSignup", "Workshop"]);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthLabel = (key: string) => `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;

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

/** The events of one season (September to August), and which program's list couldn't load. */
async function seasonEvents(program: "" | Program, season: number, current: number) {
  const all = () => true;
  const frc = async () => {
    const years = await Promise.all([eventsWhere("frc", season, all), eventsWhere("frc", season + 1, all)]);
    // The current season also keeps events announced for next fall, which no listed season has yet.
    return years.flat().filter((e) => frcEventSeason(e.start) === season || (season === current && frcEventSeason(e.start) > season));
  };
  const jobs: [Program, Promise<IndexedEvent[]>][] = [];
  if (program !== "ftc") jobs.push(["frc", frc()]);
  if (program !== "frc" && season >= FTC_FIRST_SEASON) jobs.push(["ftc", eventsWhere("ftc", season, all)]);
  const done = await Promise.allSettled(jobs.map(([, job]) => job));
  const failed = jobs.filter((_, i) => done[i].status === "rejected").map(([p]) => p);
  // With nothing to show, report the error itself.
  if (jobs.length && failed.length === jobs.length) throw (done[0] as PromiseRejectedResult).reason;
  return { events: done.flatMap((d) => (d.status === "fulfilled" ? d.value : [])).sort(byDate), failed };
}

function pageOf(list: IndexedEvent[], offset: number): EventPage {
  const end = offset + EVENT_PAGE_SIZE;
  return {
    // Leave out what only the filters use.
    rows: list.slice(offset, end).map(({ program, href, code, name, start, end, where, kind, remote }) => ({ program, href, code, name, start, end, where, kind, remote })),
    next: end < list.length ? end : null,
    total: list.length,
  };
}

/** One page of matching events, in one month ("2026-03") or all of them (""). */
export async function eventsPage(f: EventFilters, month: string, offset: number): Promise<EventPage> {
  const { ftc: current, today } = await currentSeasons();
  const { events, failed } = await seasonEvents(f.program, f.season || current, current);
  // Offsets count both programs' events, so a page with one missing would skip or repeat some.
  if (failed.length) throw new Error(`${failed[0].toUpperCase()} events couldn't load`);
  return pageOf(events.filter((e) => e.start.startsWith(month) && matches(e, f, today)), offset);
}

/**
 * What the events page renders up front: the filter choices, the months with matches, and the first
 * page of the month that starts open (the current month, else the next one with events; none for
 * other seasons). Searches and short lists skip the months: `flat` is their first page.
 */
export async function eventsView(f: EventFilters) {
  const { ftc: current, today } = await currentSeasons();
  const season = f.season || current;
  const { events, failed } = await seasonEvents(f.program, season, current);
  const list = events.filter((e) => matches(e, f, today));
  const months = new Map<string, MonthInfo>();
  for (const e of list) {
    const key = e.start.slice(0, 7);
    const m = months.get(key) ?? { key, label: monthLabel(key), count: 0 };
    m.count++;
    months.set(key, m);
  }
  const keys = [...months.keys()];
  const thisMonth = today.slice(0, 7);
  const openMonth = season !== current ? null : f.status === "past" ? (keys.at(-1) ?? null) : (keys.find((k) => k >= thisMonth) ?? null);
  const flat = f.q !== "" || list.length <= EVENT_PAGE_SIZE;
  return {
    today,
    failed,
    total: list.length,
    options: filterOptions(events, f, today),
    months: flat ? [] : [...months.values()],
    openMonth,
    openPage: !flat && openMonth ? pageOf(list.filter((e) => e.start.startsWith(openMonth)), 0) : null,
    flat: flat ? pageOf(list, 0) : null,
  };
}
