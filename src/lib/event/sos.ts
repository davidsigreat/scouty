import type { TeamId } from "../team-id.ts";
import type { NMatch, NRankCol } from "./types.ts";

/** SOS as a rankings column. */
export const SOS_COL: NRankCol = { key: "sos", label: "SOS", digits: 1, signed: true };

/** Below this share of rated teams, a schedule can't be judged. */
const MIN_RATED = 0.8;

/**
 * Strength of Schedule (SOS) in qualification matches, in points per match: how much stronger a
 * team's opponents were than its partners, compared with a random schedule at the same event.
 * 0 is a typical schedule and a positive number a harder one.
 *
 * A random schedule gives one more opponent than partners, all drawn from the other teams, so its
 * lead is the average of the others. Subtracting that keeps a strong team's schedule from looking
 * easy just because the team never has to face itself.
 */
export function strengthOfSchedule(
  matches: Pick<NMatch, "level" | "red" | "blue" | "surrogates">[],
  teams: TeamId[],
  rating: (team: TeamId) => number | null | undefined,
  size: number,
): Map<TeamId, number> {
  const rated = new Map(teams.flatMap((t) => (typeof rating(t) === "number" ? [[t, rating(t)!] as const] : [])));
  if (rated.size < 2 || rated.size < teams.length * MIN_RATED) return new Map();
  const total = [...rated.values()].reduce((a, b) => a + b, 0);
  const average = total / rated.size;
  const sum = (list: TeamId[]) => list.reduce<number>((n, t) => n + (rated.get(t) ?? average), 0);

  const leads = new Map<TeamId, number[]>();
  for (const m of matches) {
    if (m.level !== "qual" || m.red.length !== size || m.blue.length !== size) continue;
    for (const [us, them] of [
      [m.red, m.blue],
      [m.blue, m.red],
    ]) {
      for (const t of us) {
        // A surrogate's extra match doesn't count toward its ranking.
        if (m.surrogates.includes(t)) continue;
        const lead = sum(them) - sum(us.filter((x) => x !== t));
        leads.set(t, [...(leads.get(t) ?? []), lead]);
      }
    }
  }
  return new Map(
    [...leads].map(([t, list]) => {
      const own = rated.get(t);
      const others = own === undefined ? average : (total - own) / (rated.size - 1);
      return [t, list.reduce((a, b) => a + b, 0) / list.length - others];
    }),
  );
}

/** OPR says little until teams have played about this many matches each. */
const MIN_PLAYED = 3;

/** Whether an event has enough scores for OPR to rate its teams. */
export function oprReady(matches: Pick<NMatch, "level" | "red" | "blue" | "redScore">[], teams: number): boolean {
  const seats = matches.filter((m) => m.level === "qual" && m.redScore !== null).reduce((n, m) => n + m.red.length + m.blue.length, 0);
  return teams > 0 && seats / teams >= MIN_PLAYED;
}

/** 1 for the hardest schedule. Null without an SOS. */
export function sosRank(values: (number | null | undefined)[], own: number | null | undefined): number | null {
  if (typeof own !== "number") return null;
  return 1 + values.filter((v) => typeof v === "number" && v > own).length;
}
