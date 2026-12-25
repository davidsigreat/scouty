/** A season's events by week, for the FRC and FTC lists. The two count weeks differently, so a list of both goes by month. */
import type { IndexedEvent, Program } from "./filters.ts";

type Dated = Pick<IndexedEvent, "start" | "end" | "kind" | "week">;

/** "pre", "w01" and up, "cmp" (Worlds), "other" or "off". */
export type SeasonGroup = { key: string; label: string; /** First and last day, for finding the current one. */ from: string; to: string };

const ORDER = ["pre", "w", "cmp", "other", "off"];
const place = (key: string) => ORDER.indexOf(key[0] === "w" ? "w" : key);
export const byGroup = (a: string, b: string) => place(a) - place(b) || a.localeCompare(b);

/** FRC seasons end by about week 8. Events postponed to the summer get numbers up to 19, which nobody uses. */
const FRC_LAST = 10;
const WEEK = 7 * 86_400_000;
const NAMES: Record<string, string> = { pre: "Preseason", cmp: "Championship", other: "Other events", off: "Offseason" };

const day = (d: string) => d.slice(0, 10);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const monday = (d: string) => {
  const t = Date.parse(`${day(d)}T00:00:00Z`);
  return t - ((new Date(t).getUTCDay() + 6) % 7) * 86_400_000;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "Mar 16 – 22, 2026" */
export function span(from: string, to: string): string {
  const short = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;
  if (from === to) return `${short(from)}, ${from.slice(0, 4)}`;
  const start = from.slice(0, 4) === to.slice(0, 4) ? short(from) : `${short(from)}, ${from.slice(0, 4)}`;
  return `${start} – ${from.slice(0, 7) === to.slice(0, 7) ? Number(to.slice(8, 10)) : short(to)}, ${to.slice(0, 4)}`;
}

/**
 * Sorts a season into weeks. `events` is the whole season, so filtering the list doesn't move them.
 * FRC's weeks have official numbers. FTC's don't, so week 1 is the first with a competition that counts.
 */
export function seasonWeeks(program: Program, events: Dated[]): { of: (e: Dated) => string; groups: Map<string, SeasonGroup> } {
  const worlds = events.filter((e) => ["WC", "CD", "CF"].includes(e.kind.code)).map((e) => day(e.end));
  const over = worlds.sort().at(-1) ?? "9999";
  const counts = events.filter((e) => e.kind.tone === "meet" || e.kind.tone === "qualifier").map((e) => monday(e.start));
  const first = counts.length ? Math.min(...counts) : NaN;

  const of = (e: Dated): string => {
    const code = e.kind.code;
    if (["WC", "CD", "CF"].includes(code)) return "cmp";
    if (code === "OS" || day(e.start) > over) return "off";
    if (program === "frc") {
      if (code === "PS") return "pre";
      return e.week && e.week <= FRC_LAST ? `w${String(e.week).padStart(2, "0")}` : "other";
    }
    const n = Math.round((monday(e.start) - first) / WEEK) + 1;
    return Number.isNaN(n) ? "other" : n < 1 ? "pre" : `w${String(n).padStart(2, "0")}`;
  };

  const groups = new Map<string, SeasonGroup>();
  // A few offseason events are held during the season. The offseason's dates leave them out if there are later ones.
  const after = events.some((e) => day(e.start) > over);
  for (const e of events) {
    const key = of(e);
    if (key === "off" && after && day(e.start) <= over) continue;
    // Weeks run from Monday to Sunday. The rest go from their first event to their last.
    const from = key[0] === "w" ? iso(monday(e.start)) : day(e.start);
    const to = key[0] === "w" ? iso(monday(e.start) + 6 * 86_400_000) : day(e.end);
    const g = groups.get(key);
    if (!g) groups.set(key, { key, label: "", from, to });
    else {
      if (from < g.from) g.from = from;
      if (to > g.to) g.to = to;
    }
  }
  for (const g of groups.values()) g.label = `${NAMES[g.key] ?? `Week ${Number(g.key.slice(1))}`} · ${span(g.from, g.to)}`;
  return { of, groups };
}
