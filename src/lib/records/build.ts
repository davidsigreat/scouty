import type { TeamId } from "../team-id.ts";

/** How many matches each list shows. */
export const TOP = 10;

export type RecordRow = {
  /** Its place. Equal matches share one. */
  rank: number;
  /** What the list goes by: "964", or "0.7%" for upsets. */
  value: string;
  /** The alliance that did it, or both for a combined score. */
  teams: TeamId[];
  /** Who they played, where the list says. */
  against: TeamId[];
  /** The final score, own alliance first. */
  score: [number, number] | null;
  match: string;
  href: string;
  event: string;
  eventHref: string;
};

/** One entry before it has a place. Entries must come in order, best first. */
export type Entry = Omit<RecordRow, "rank" | "value"> & { n: number };

/** The first `TOP` entries with their places: 1, 2, 2, 4. */
export function ranked(entries: Entry[], show: (n: number) => string = String): RecordRow[] {
  let rank = 1;
  return entries.slice(0, TOP).map(({ n, ...e }, i, all) => {
    if (i > 0 && all[i - 1].n !== n) rank = i + 1;
    return { rank, value: show(n), ...e };
  });
}

export type Side = { teams: TeamId[]; clean: number; total: number };
/** An alliance's score in a match that `id` names. */
export type Scored = { id: string; own: Side; other: Side };

/**
 * The matches with the most points by both alliances, from the season's best alliance scores (`top`, best
 * first). A match missing from `top` has two alliances that each scored at most as much as its last one, so
 * only matches above twice that are sure to be the season's highest. `all`: `top` is every score there is.
 */
export function bestCombined(top: Scored[], all: boolean): (Scored & { sum: number })[] {
  const floor = all || !top.length ? -Infinity : 2 * top[top.length - 1].own.clean;
  const seen = new Set<string>();
  return top
    .flatMap((s) => {
      if (seen.has(s.id)) return [];
      seen.add(s.id);
      const sum = s.own.clean + s.other.clean;
      return sum >= floor ? [{ ...s, sum }] : [];
    })
    .sort((a, b) => b.sum - a.sum);
}

/** A match with the red alliance's chance to win beforehand, from 0 to 1. */
export type Odds = { key: string; red: TeamId[]; blue: TeamId[]; redScore: number; blueScore: number; redChance: number };
export type Upset = { key: string; chance: number; winner: TeamId[]; loser: TeamId[]; score: [number, number] };

/**
 * The wins that looked least likely, from the matches blue was surest to win (`blueFavored`, surest first)
 * and the ones red was. Each list stops somewhere, so only upsets at least as big as both lists reach are
 * sure to be the season's biggest. A favorite that scored nothing was most likely disqualified or absent.
 */
export function biggestUpsets(blueFavored: Odds[], redFavored: Odds[]): Upset[] {
  const end = Math.min(0.5, blueFavored.at(-1)?.redChance ?? 0.5, 1 - (redFavored.at(-1)?.redChance ?? 0.5));
  const seen = new Set<string>();
  return [...blueFavored, ...redFavored]
    .flatMap((m): Upset[] => {
      if (seen.has(m.key)) return [];
      seen.add(m.key);
      const redWon = m.redScore > m.blueScore;
      const chance = redWon ? m.redChance : 1 - m.redChance;
      if (m.redScore === m.blueScore || chance > end || chance >= 0.5 || Math.min(m.redScore, m.blueScore) <= 0) return [];
      return [{ key: m.key, chance, winner: redWon ? m.red : m.blue, loser: redWon ? m.blue : m.red, score: redWon ? [m.redScore, m.blueScore] : [m.blueScore, m.redScore] }];
    })
    .sort((a, b) => a.chance - b.chance);
}

/** 0.0071 -> "0.7%" */
export const percent = (chance: number): string => (chance < 0.001 ? "under 0.1%" : `${(chance * 100).toFixed(1)}%`);

/** "sf7m1" -> its level and numbers. Null if it isn't a match. */
export function parseSlug(slug: string): { comp_level: string; set_number: number; match_number: number } | null {
  const qual = /^qm(\d+)$/.exec(slug);
  if (qual) return { comp_level: "qm", set_number: 1, match_number: Number(qual[1]) };
  const m = /^(ef|qf|sf|f)(\d+)m(\d+)$/.exec(slug);
  return m && { comp_level: m[1], set_number: Number(m[2]), match_number: Number(m[3]) };
}
