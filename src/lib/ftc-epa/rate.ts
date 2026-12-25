/**
 * EPA (Expected Points Added) for FTC, after Statbotics' rating for FRC: a team starts from an
 * estimate, and each match moves it by part of the difference between its alliance's score and what
 * the two teams were expected to score. Penalty points are left out.
 *
 * The numbers below were picked on 2024-25 and 2025-26 (75,000 matches), then checked on 2026-27 up
 * to December: from before each event it picked 74.2% of winners, against 73.8% for a team's best
 * earlier OPR, with more accurate win chances.
 */

/** One alliance's score: total without penalties, auto, teleop, then 0 or 1 for each bonus ranking point. */
export type Parts = number[];
export type RatedMatch = { red: number[]; blue: number[]; redParts: Parts; blueParts: Parts };
export type Rating = { /** In the order of Parts. */ v: Parts; played: number };

/** How much of a surprise a team takes on: more in its first matches, when little is known about it. */
const FIRST = 0.5;
const LATER = 0.3;
const SETTLES = 6;
/** A new team starts below the average of teams that are already playing. */
const NEW_TEAM = 0.75;
/** How much of last season's lead over the average a returning team starts with. */
const CARRY = 0.3;
/** Matches the season's average score is taken over, since scores rise as the season goes on. */
const WINDOW = 1000;

export const learningRate = (played: number) => Math.max(LATER, FIRST - ((FIRST - LATER) * played) / SETTLES);

/**
 * Every team's EPA after these matches, which must be in the order they were played.
 * `last`: how far above (0.5 = 50%) or below an average team each one finished last season.
 */
export function rateSeason(matches: Iterable<RatedMatch>, last: (team: number) => number | undefined = () => undefined): { teams: Map<number, Rating>; average: Parts } {
  const teams = new Map<number, Rating>();
  let average: Parts = [];
  let seen = 0;
  for (const m of matches) {
    const middle = m.redParts.map((v, i) => (v + m.blueParts[i]) / 2);
    if (!seen) average = middle;
    const get = (team: number) => {
      let t = teams.get(team);
      if (!t) teams.set(team, (t = { v: average.map((a) => (a / 2) * (NEW_TEAM + CARRY * (last(team) ?? 0))), played: 0 }));
      return t;
    };
    // Both alliances are looked at before either changes.
    const sides = ([[m.red, m.redParts], [m.blue, m.blueParts]] as const).map(([ids, parts]) => {
      const list = ids.map(get);
      return { list, miss: parts.map((p, i) => p - list.reduce((n, t) => n + t.v[i], 0)) };
    });
    for (const { list, miss } of sides) {
      for (const t of list) {
        const rate = learningRate(t.played++) / list.length;
        t.v = t.v.map((v, i) => v + rate * miss[i]);
      }
    }
    seen++;
    const weight = Math.max(1 / WINDOW, 1 / (seen + 1));
    average = average.map((a, i) => a + weight * (middle[i] - a));
  }
  return { teams, average };
}

/** What next season starts from: a team's lead over an average one, as a share, within reason. */
export function leadOver(total: number, average: number): number {
  return Math.round(100 * Math.min(3, Math.max(-0.7, total / (average / 2) - 1))) / 100;
}
