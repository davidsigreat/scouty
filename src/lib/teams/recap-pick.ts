/** Chooses what a season recap highlights. Kept free of data loading so it can be tested. */

export type RecapEvent = {
  name: string;
  finish: "winner" | "finalist" | null;
  /** Qualification rank, out of `teams`. */
  rank: number | null;
  teams: number;
  awards: string[];
};

const FINISH = { winner: 2, finalist: 1 };

/** The team's best event: how far it got, then how high it ranked among how many. */
export function bestEvent(events: RecapEvent[]): RecapEvent | null {
  const above = (e: RecapEvent) => (e.rank && e.teams ? 1 - e.rank / e.teams : -1);
  const ranked = events
    .filter((e) => e.finish || e.rank)
    .sort((a, b) => (b.finish ? FINISH[b.finish] : 0) - (a.finish ? FINISH[a.finish] : 0) || above(b) - above(a));
  return ranked[0] ?? null;
}

/** "Winner · ranked 3rd of 41" */
export function eventResult(e: RecapEvent): string {
  const rank = e.rank ? `ranked ${ordinal(e.rank)}${e.teams ? ` of ${e.teams}` : ""}` : "";
  const text = [e.finish === "winner" ? "Winner" : e.finish === "finalist" ? "Finalist" : "", rank].filter(Boolean).join(" · ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function ordinal(n: number): string {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix}`;
}

/** Awards won, most often first, with repeats counted: "Inspire Award ×2". */
export function countAwards(events: RecapEvent[]): string[] {
  const m = new Map<string, number>();
  for (const a of events.flatMap((e) => e.awards)) m.set(a, (m.get(a) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]).map(([name, n]) => (n > 1 ? `${name} ×${n}` : name));
}
