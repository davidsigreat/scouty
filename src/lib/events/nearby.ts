import type { EventRow } from "./filters";

/** The dates `days` before and after a day: ["2026-12-10", "2027-01-07"] for 14 days around 2026-12-24. */
export function windowAround(today: string, days: number): [from: string, to: string] {
  const at = (d: number) => new Date(Date.parse(today) + d * 86_400_000).toISOString().slice(0, 10);
  return [at(-days), at(days)];
}

/** Competitions that are on at some point between two dates: finished lately, happening now or coming up soon. */
export const eventsBetween = <E extends Pick<EventRow, "start" | "end" | "kind">>(events: E[], from: string, to: string): E[] =>
  events.filter((e) => !e.kind.noMatches && e.end.slice(0, 10) >= from && e.start.slice(0, 10) <= to);
