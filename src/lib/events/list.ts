import "server-only";
import { ftcEvents } from "@/lib/ftcscout";
import { place } from "@/lib/format";
import { tbaEvents } from "@/lib/tba";
import { frcEventKind, ftcEventKind, type EventKind } from "./kind";

/** One event in a season list (shared with the client). */
export type EventRow = {
  href: string;
  /** Event code: FRC key without the year ("hiho"), FTC code ("USHIHON"). */
  code: string;
  name: string;
  start: string;
  end: string;
  where: string;
  kind: EventKind;
  remote: boolean;
};
/** `types` counts the month's events by type code. */
export type MonthInfo = { key: string; label: string; count: number; types: Record<string, number> };
export type TypeInfo = { code: string; label: string; count: number };
export type EventPage = { rows: EventRow[]; next: number | null; total: number };
/** `type` is a type code such as "LM"; "" for any. */
export type EventQuery = { q: string; month: string; type: string };

export const EVENT_PAGE_SIZE = 30;

const FTC_HIDDEN = new Set(["VolunteerSignup", "Workshop"]);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const monthLabel = (key: string) => `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;

const byDate = (a: EventRow, b: EventRow) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name);

/** Every event of a season, sorted by date. The upstream list is fetched once and cached. */
export function seasonEvents(program: "frc" | "ftc", season: number): Promise<EventRow[]> {
  return eventsWhere(program, season, () => true);
}

/** A season's events in the places `keep` accepts, sorted by date. */
export async function eventsWhere(program: "frc" | "ftc", season: number, keep: (state: string | null, country: string | null) => boolean): Promise<EventRow[]> {
  const rows: EventRow[] =
    program === "frc"
      ? (await tbaEvents(season)).filter((e) => keep(e.state_prov, e.country)).map((e) => ({
          href: `/frc/event/${e.key}`,
          code: e.key.slice(4),
          name: e.name,
          start: e.start_date,
          end: e.end_date,
          where: place(e.city, e.state_prov, e.country),
          kind: frcEventKind(e.event_type),
          remote: false,
        }))
      : (await ftcEvents(season))
          .filter((e) => !FTC_HIDDEN.has(e.type) && keep(e.state, e.country))
          .map((e) => ({
            href: `/ftc/event/${e.season}/${e.code}`,
            code: e.code,
            name: e.name,
            start: e.start,
            end: e.end,
            where: place(e.city, e.state, e.country),
            kind: ftcEventKind(e.type, e.name),
            remote: e.remote,
          }));
  return rows.sort(byDate);
}

/** Months of the season with how many events each has. */
export function monthIndex(rows: EventRow[]): MonthInfo[] {
  const m = new Map<string, MonthInfo>();
  for (const r of rows) {
    const key = r.start.slice(0, 7);
    const info = m.get(key) ?? { key, label: monthLabel(key), count: 0, types: {} };
    info.count++;
    info.types[r.kind.code] = (info.types[r.kind.code] ?? 0) + 1;
    m.set(key, info);
  }
  return [...m.values()];
}

/** The season's event types, most common first. */
export function typeIndex(rows: EventRow[]): TypeInfo[] {
  const m = new Map<string, TypeInfo>();
  for (const { kind } of rows) {
    const info = m.get(kind.code) ?? { code: kind.code, label: kind.label, count: 0 };
    info.count++;
    m.set(kind.code, info);
  }
  return [...m.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

/** One page of events, filtered by month, type and search text. */
export function pageEvents(rows: EventRow[], query: EventQuery, offset: number): EventPage {
  const needle = query.q.trim().toLowerCase();
  const list = rows.filter(
    (r) =>
      (!query.month || r.start.startsWith(query.month)) &&
      (!query.type || r.kind.code === query.type) &&
      (!needle || `${r.name} ${r.where} ${r.kind.label} ${r.remote ? "remote" : ""} ${r.code}`.toLowerCase().includes(needle)),
  );
  const end = offset + EVENT_PAGE_SIZE;
  return { rows: list.slice(offset, end), next: end < list.length ? end : null, total: list.length };
}

/**
 * What the events page renders up front: the month index, and the first page of the month that
 * starts open (the current month, else the next month with events; none for other seasons).
 */
export async function initialEventsView(program: "frc" | "ftc", season: number, today: string, isCurrent: boolean) {
  const rows = await seasonEvents(program, season);
  const months = monthIndex(rows);
  const thisMonth = today.slice(0, 7);
  const openMonth = isCurrent ? (months.find((m) => m.key === thisMonth) ?? months.find((m) => m.key > thisMonth) ?? null)?.key ?? null : null;
  const openPage = openMonth ? pageEvents(rows, { q: "", month: openMonth, type: "" }, 0) : null;
  return { months, types: typeIndex(rows), openMonth, openPage };
}
