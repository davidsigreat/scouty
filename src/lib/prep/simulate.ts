import type { TeamId } from "../team-id.ts";
import type { NMatch } from "../event/types.ts";

/**
 * Where teams are likely to finish in the qualification rankings: plays out the matches that are left
 * thousands of times. Results so far are kept. Without a schedule, each run draws a random one.
 */

export type SimTeam = {
  team: TeamId;
  /** Expected points per match (EPA). */
  epa: number;
  /** Rating for each bonus ranking point: an alliance's sum of these gives its chance to earn it. */
  bonus: number[];
};
export type SimMatch = Pick<NMatch, "red" | "blue" | "surrogates" | "redScore" | "blueScore" | "redBonus" | "blueBonus">;

export type RankOdds = {
  team: TeamId;
  /** Average finish. */
  average: number;
  /** 8 of 10 runs finish between these two ranks. */
  best: number;
  worst: number;
  /** Chance to finish first, and among the teams that captain a playoff alliance. */
  first: number;
  top: number;
};

export type SimInput = {
  teams: SimTeam[];
  /** Every qualification match on the schedule, played or not. Empty if it isn't out. */
  matches: SimMatch[];
  /** Robots per alliance. */
  size: number;
  /** Matches each team plays, for drawing a schedule. */
  perTeam: number;
  /** Red's chance to win, from both alliances' expected points. */
  win: (red: number, blue: number) => number;
  /** Ranks that count as the top. */
  cut: number;
  winPoints: number;
  runs?: number;
  /** How far off a team's EPA can be, as a share of it. */
  doubt?: number;
};

/** Always the same numbers for the same event, so the odds only move when the data does. (mulberry32) */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An alliance's chance at a bonus ranking point. The curve is Statbotics'. */
export const bonusChance = (sum: number) => 1 / (1 + Math.exp(-4 * (sum - 0.5)));

/**
 * Matches as team indexes, 2 x `size` in a row: everyone plays once before anyone plays again. If the
 * last match isn't full, teams play an extra one that doesn't count for them, like surrogates.
 */
export function drawSchedule(teams: number, perTeam: number, size: number, rnd: () => number): { teams: number[]; extra: boolean[] }[] {
  const seats = size * 2;
  if (teams < seats) return [];
  const order: number[] = [];
  const total = Math.ceil((teams * perTeam) / seats) * seats;
  while (order.length < total) {
    const round = Array.from({ length: teams }, (_, i) => i);
    for (let i = teams - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [round[i], round[j]] = [round[j], round[i]];
    }
    // A match can span two rounds: its first teams can't come up again to finish it.
    const open = order.length % seats;
    const busy = open ? order.slice(-open) : [];
    if (busy.length) round.sort((a, b) => Number(busy.includes(a)) - Number(busy.includes(b)));
    order.push(...round);
  }
  const count = new Array<number>(teams).fill(0);
  return Array.from({ length: total / seats }, (_, i) => {
    const list = order.slice(i * seats, (i + 1) * seats);
    return { teams: list, extra: list.map((t) => ++count[t] > perTeam) };
  });
}

/** Most likely finish first. Empty if there's nothing left to play, or too few teams. */
export function simulateRanks({ teams, matches, size, perTeam, win, cut, winPoints, runs = 4000, doubt = 0.3 }: SimInput): RankOdds[] {
  const n = teams.length;
  if (n < size * 2) return [];
  const index = new Map(teams.map((t, i) => [t.team, i]));
  const bonuses = Math.max(0, ...teams.map((t) => t.bonus.length));

  const points = new Float64Array(n);
  const scores = new Float64Array(n);
  const played = new Float64Array(n);
  const left: { teams: number[]; extra: boolean[] }[] = [];
  for (const m of matches) {
    const all = [...m.red, ...m.blue];
    if (m.redScore === null || m.blueScore === null) {
      const ids = all.map((t) => index.get(t) ?? -1);
      if (m.red.length === size && m.blue.length === size && !ids.includes(-1)) left.push({ teams: ids, extra: all.map((t) => m.surrogates.includes(t)) });
      continue;
    }
    for (const [us, own, other, bonus] of [
      [m.red, m.redScore, m.blueScore, m.redBonus],
      [m.blue, m.blueScore, m.redScore, m.blueBonus],
    ] as const) {
      const earned = (own > other ? winPoints : own === other ? 1 : 0) + (bonus?.filter(Boolean).length ?? 0);
      for (const t of us) {
        const i = index.get(t);
        if (i === undefined || m.surrogates.includes(t)) continue;
        points[i] += earned;
        scores[i] += own;
        played[i]++;
      }
    }
  }
  if (matches.length && !left.length) return [];

  const rnd = random(n * 7919 + matches.length * 31 + left.length);
  const finishes = teams.map(() => new Uint32Array(n));
  const strength = new Float64Array(n);
  const p = new Float64Array(n);
  const s = new Float64Array(n);
  const g = new Float64Array(n);
  const order = teams.map((_, i) => i);

  for (let run = 0; run < runs; run++) {
    p.set(points);
    s.set(scores);
    g.set(played);
    for (let i = 0; i < n; i++) {
      // Sum of uniforms: close enough to a bell curve, and quick.
      const wobble = (rnd() + rnd() + rnd() + rnd() - 2) * Math.sqrt(3);
      strength[i] = Math.max(0, teams[i].epa * (1 + doubt * wobble));
    }
    for (const m of matches.length ? left : drawSchedule(n, perTeam, size, rnd)) {
      let red = 0;
      let blue = 0;
      for (let k = 0; k < size; k++) {
        red += strength[m.teams[k]];
        blue += strength[m.teams[k + size]];
      }
      const redWins = rnd() < win(red, blue);
      for (const side of [0, 1]) {
        let earned = (side === 0) === redWins ? winPoints : 0;
        for (let b = 0; b < bonuses; b++) {
          let sum = 0;
          for (let k = 0; k < size; k++) sum += teams[m.teams[side * size + k]].bonus[b] ?? 0;
          if (rnd() < bonusChance(sum)) earned++;
        }
        for (let k = side * size; k < (side + 1) * size; k++) {
          if (m.extra[k]) continue;
          const i = m.teams[k];
          p[i] += earned;
          s[i] += side ? blue : red;
          g[i]++;
        }
      }
    }
    // Average ranking points, then average score.
    for (let i = 0; i < n; i++) {
      if (!g[i]) continue;
      p[i] /= g[i];
      s[i] /= g[i];
    }
    order.sort((a, b) => p[b] - p[a] || s[b] - s[a]);
    order.forEach((i, rank) => finishes[i][rank]++);
  }

  const at = (counts: Uint32Array, share: number) => {
    let sum = 0;
    return 1 + counts.findIndex((c) => (sum += c) >= share * runs);
  };
  return teams
    .map(({ team }, i) => ({
      team,
      average: finishes[i].reduce((a, c, r) => a + c * (r + 1), 0) / runs,
      best: at(finishes[i], 0.1),
      worst: at(finishes[i], 0.9),
      first: finishes[i][0] / runs,
      top: finishes[i].slice(0, cut).reduce((a, c) => a + c, 0) / runs,
    }))
    .sort((a, b) => a.average - b.average);
}
