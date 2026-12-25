/** The events list's filters and how they apply (shared by server and browser, so no server-only). */
import { countryOf, inRegion, REGIONS, WHOLE } from "../regions/list.ts";
import type { EventKind } from "./kind.ts";

export type Program = "frc" | "ftc";

/** One event in the list. */
export type EventRow = {
  program: Program;
  href: string;
  /** Event code: FRC key without the year ("hiho"), FTC code ("USHIHON"). */
  code: string;
  name: string;
  start: string;
  end: string;
  where: string;
  kind: EventKind;
  remote: boolean;
  /** The season week or other heading it's under, when the list goes by week. */
  group?: string;
};
export type Choice = { value: string; label: string };
export type Option = Choice & { count: number };
/** An event with what the filters need to know about it. */
export type IndexedEvent = EventRow & { regions: Choice[]; /** FRC's official season week, from 1. */ week?: number };

export const STATUSES = [
  { value: "live", label: "Happening now" },
  { value: "upcoming", label: "Coming up" },
  { value: "past", label: "Finished" },
] as const;

/** "" (or 0 for the season, meaning the current one) leaves a filter off. */
export type EventFilters = {
  program: "" | Program;
  /** Named by its first year for both programs: 2025 is FTC from September 2025 and all of FRC 2026, offseason included. */
  season: number;
  /** Type code such as "LM". */
  type: string;
  /** Slug of a country, state or province, such as "usa" or "hawaii". */
  region: string;
  status: "" | (typeof STATUSES)[number]["value"];
  q: string;
  /** FRC's and FTC's own lists go by season week (""), unless "month". */
  by: "" | "month";
};

export function parseEventFilters(get: (k: string) => string | null | undefined): EventFilters {
  const clean = (k: string, ok: RegExp) => (ok.test(get(k) ?? "") ? get(k)! : "");
  const program = clean("program", /^(frc|ftc)$/) as EventFilters["program"];
  // `year` is the FRC year in addresses from before the lists were combined.
  const season = Number(get("season")) || Number(get("year")) - 1;
  return {
    program,
    season: Number.isInteger(season) && season >= 1991 && season < 2100 ? season : 0,
    type: clean("type", /^[A-Z]{2,3}$/),
    region: clean("region", /^[a-z0-9-]{1,60}$/),
    status: clean("status", /^(live|upcoming|past)$/) as EventFilters["status"],
    q: (get("q") ?? "").trim().slice(0, 100),
    by: program && (clean("by", /^month$/) as EventFilters["by"]),
  };
}

export function eventQueryString(f: EventFilters, extra: Record<string, string | number> = {}): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...f, ...extra })) if (v) p.set(k, String(v));
  return p.toString();
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-03" -> "March 2026" */
export const monthLabel = (key: string) => `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;

/** Whether the list goes by season week. FRC and FTC count weeks differently, so together they go by month. */
export const byWeek = (f: Pick<EventFilters, "program" | "by">) => f.program !== "" && f.by !== "month";

/** The season an FRC year's events are listed under. Fall offseason events still play that year's game, so 2026 is all 2025–26. */
export const frcEventSeason = (year: number) => year - 1;

/** The September-to-August season a date falls in, "2026-10-10" -> 2026: how FRC events are listed next to FTC's. */
export const schoolYearOf = (date: string) => Number(date.slice(0, 4)) - (Number(date.slice(5, 7)) >= 9 ? 0 : 1);

/** The season the list opens on. In the fall FTC has started its next season, but FRC is still in its offseason. */
export const defaultEventSeason = (program: EventFilters["program"], current: { frc: number; ftc: number }) =>
  program === "frc" ? frcEventSeason(current.frc) : current.ftc;

const slugOf = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");

/** The regions an event is in: its country, plus its state or province in the USA and Canada. */
export function regionsOf(state: string | null, country: string | null): Choice[] {
  const found = [...WHOLE, ...REGIONS].filter((r) => inRegion(r, state, country));
  if (found.length) return found.map((r) => ({ value: r.slug, label: r.name }));
  if (!country) return [];
  // Georgia the country isn't Georgia the state.
  const slug = slugOf(country);
  return [{ value: REGIONS.some((r) => r.slug === slug) ? `${slug}-country` : slug, label: country }];
}

export function matches(e: IndexedEvent, f: EventFilters, today: string): boolean {
  const needle = f.q.toLowerCase();
  const start = e.start.slice(0, 10);
  const end = e.end.slice(0, 10);
  return (
    (!f.program || e.program === f.program) &&
    (!f.type || e.kind.code === f.type) &&
    (!f.region || e.regions.some((r) => r.value === f.region)) &&
    (!f.status || f.status === (start > today ? "upcoming" : end < today ? "past" : "live")) &&
    (!needle || `${e.name} ${e.where} ${e.regions.map((r) => r.label).join(" ")} ${e.kind.label} ${e.remote ? "remote" : ""} ${e.code}`.toLowerCase().includes(needle))
  );
}

/**
 * What each filter can be set to, with how many events that would leave given the other filters.
 * `states` are those of the chosen country. The choice in use stays listed even when nothing matches it.
 */
export function filterOptions(events: IndexedEvent[], f: EventFilters, today: string): { types: Option[]; countries: Option[]; states: Option[] } {
  const count = (off: "type" | "region", inUse: string, of: (e: IndexedEvent) => Choice[]): Option[] => {
    const rest = { ...f, [off]: "" };
    const m = new Map<string, Option>();
    for (const e of events) {
      const hit = matches(e, rest, today);
      for (const c of of(e)) {
        if (!hit && c.value !== inUse) continue;
        const o = m.get(c.value) ?? { ...c, count: 0 };
        if (hit) o.count++;
        m.set(c.value, o);
      }
    }
    return [...m.values()].sort((a, b) => a.label.localeCompare(b.label));
  };
  // The USA and Canada first; the rest stay in order.
  const whole = (o: Option) => (WHOLE.findIndex((r) => r.slug === o.value) + 1 || WHOLE.length + 1);
  const country = countryOf(f.region);
  return {
    types: count("type", f.type, (e) => [{ value: e.kind.code, label: e.kind.label }]).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
    countries: count("region", country, (e) => e.regions.slice(0, 1)).sort((a, b) => whole(a) - whole(b)),
    states: count("region", f.region, (e) => (e.regions[0]?.value === country ? e.regions.slice(1) : [])),
  };
}
