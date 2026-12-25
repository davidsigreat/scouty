/**
 * How many Worlds spots each group of FRC teams gets. FIRST posts these every December, so add a season
 * once a year: https://www.firstinspires.org/resources/library/frc/championship-eligibility
 * Without an entry, the race shows points but no line.
 */
export type RaceRules = {
  /** Spots for regional teams, won at regionals or through the pool. */
  regional: number;
  /** By The Blue Alliance's district abbreviation. */
  districts: Record<string, number>;
  /** Hall of Fame teams. They get in without taking any of the spots above. */
  prequalified: number[];
};

/** From this year, spots go by points. In 2025 some went straight to award winners. */
export const RACE_FIRST = 2026;

export const RULES: Record<number, RaceRules> = {
  2026: {
    regional: 249,
    districts: { ca: 46, fch: 19, fim: 83, fin: 12, fma: 23, fnc: 15, fsc: 7, isr: 12, ne: 32, ont: 19, pch: 13, pnw: 21, tx: 28, win: 12 },
    prequalified: [],
  },
  2027: {
    regional: 242,
    districts: { ca: 48, fch: 19, fim: 85, fin: 12, fma: 23, fnc: 18, fsc: 7, isr: 12, ne: 32, ont: 20, pch: 13, pnw: 20, tx: 28, win: 12 },
    prequalified: [6352, 5985, 2486, 321, 1629, 503, 4613, 1816, 1902],
  },
};

/** Teams that qualify straight from a regional: the best by points there without a spot yet. */
export const directSpots = (country: string | null): number => (country === "USA" ? 3 : 4);

/** Only a team's first two regionals, or two home district events, count for points. */
export const COUNTED_EVENTS = 2;
