/** Percentile tiers for coloring stats (shared by server and browser). */

/** Values at the 99th, 90th, 75th and 25th percentiles. */
export type Cutoffs = { p99: number; p90: number; p75: number; p25: number };
export type Tier = "top" | "high" | "good" | "mid" | "low";

/** Expected ranking points use fixed steps: most teams sit near 0, so percentiles would say little. */
export const RP_CUTOFFS: Cutoffs = { p99: 1, p90: 0.75, p75: 0.5, p25: -1000 };

/** Fewer values than this say too little to rank. */
const MIN_GROUP = 8;

/** Strictly above a cutoff, so a stat where most teams share one value stays uncolored. */
export function tierOf(v: number | null | undefined, c: Cutoffs | null | undefined): Tier {
  if (v === null || v === undefined || !c) return "mid";
  if (v > c.p99) return "top";
  if (v > c.p90) return "high";
  if (v > c.p75) return "good";
  return v < c.p25 ? "low" : "mid";
}

/** Tier of the `rank`th best out of `count`. */
export function tierOfRank(rank: number | null, count: number | null): Tier {
  if (!rank || !count || count < MIN_GROUP) return "mid";
  return tierOf(1 - rank / count, { p99: 0.99, p90: 0.9, p75: 0.75, p25: 0.25 });
}

/** Cutoffs of a small group, such as the teams at one event. */
export function cutoffsOf(values: (number | null | undefined)[]): Cutoffs | null {
  const s = values.filter((v): v is number => typeof v === "number").sort((a, b) => a - b);
  if (s.length < MIN_GROUP) return null;
  const at = (p: number) => {
    const i = p * (s.length - 1);
    const lo = Math.floor(i);
    return s[lo] + (i - lo) * ((s[lo + 1] ?? s[lo]) - s[lo]);
  };
  return { p99: at(0.99), p90: at(0.9), p75: at(0.75), p25: at(0.25) };
}
