import type { Parts, RatedMatch } from "./rate.ts";

/** Loading a season's scores a week of events at a time (shared by the site and scripts/ftc-last-season.mjs). */

type DatedEvent = { code: string; start: string; end: string };
export type Week = { /** Monday and Sunday. */ from: string; to: string; /** Events that go on past the Sunday: a search by dates leaves them out. */ longer: string[] };

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

/** The weeks that events started in, oldest first. */
export function weeksOf(events: DatedEvent[]): Week[] {
  const weeks = new Map<string, Week>();
  for (const e of events) {
    const start = Date.parse(`${e.start.slice(0, 10)}T00:00:00Z`);
    if (Number.isNaN(start)) continue;
    const monday = start - ((new Date(start).getUTCDay() + 6) % 7) * DAY;
    const from = iso(monday);
    const week = weeks.get(from) ?? { from, to: iso(monday + 6 * DAY), longer: [] };
    if (e.end.slice(0, 10) > week.to) week.longer.push(e.code);
    weeks.set(from, week);
  }
  return [...weeks.values()].sort((a, b) => a.from.localeCompare(b.from));
}

type Score = { totalPoints: number; totalPointsNp: number; autoPoints: number; dcPoints: number; [rp: string]: number | boolean };
export type WeekEvent = DatedEvent & {
  name: string;
  type: string;
  remote: boolean;
  teams: { teamNumber: number; stats: { wins?: number; losses?: number; ties?: number; opr?: { totalPointsNp: number; autoPoints: number; dcPoints: number } | null } | null }[];
  matches: { id: number; tournamentLevel: string; scores: { red?: Score | null; blue?: Score | null } | null; teams: { teamNumber: number; alliance: "Red" | "Blue" | "Solo"; surrogate: boolean; onField: boolean }[] }[];
};

/** `type`: the season's score type, such as "2026". `rp`: names of its bonus ranking points. */
export function weekQuery(season: number, type: string, rp: string[], week: Week): string {
  const score = `totalPoints totalPointsNp autoPoints dcPoints ${rp.join(" ")}`;
  const fields = `code name type start end remote matches { id tournamentLevel scores { ... on MatchScores${type} { red { ${score} } blue { ${score} } } } teams { teamNumber alliance surrogate onField } }
    teams { teamNumber stats { ... on TeamEventStats${type} { wins losses ties opr { totalPointsNp autoPoints dcPoints } } } }`;
  // The codes come from FTCScout's own list.
  return `{
    week: eventsSearch(season: ${season}, start: "${week.from}", end: "${week.to}", limit: 1000) { ${fields} }
    ${week.longer.map((code, i) => `e${i}: eventByCode(season: ${season}, code: ${JSON.stringify(code)}) { ${fields} }`).join("\n")}
  }`;
}

export type WeekData = { week: WeekEvent[]; [longer: string]: WeekEvent[] | WeekEvent | null };

function inOrder({ week, ...longer }: WeekData): WeekEvent[] {
  const events = [...week, ...(Object.values(longer) as (WeekEvent | null)[]).filter((e) => e !== null)];
  return events.filter((e) => !e.remote).sort((a, b) => a.start.localeCompare(b.start) || a.code.localeCompare(b.code));
}

/** A week's scored matches between two full alliances, in the order they were played. */
export function weekMatches(data: WeekData, rp: string[], counts: (e: WeekEvent) => boolean): RatedMatch[] {
  const parts = (s: Score): Parts => [s.totalPointsNp, s.autoPoints, s.dcPoints, ...rp.map((k) => (s[k] === true ? 1 : 0))];
  return inOrder(data)
    .filter(counts)
    .flatMap((e) =>
      [...e.matches]
        .sort((a, b) => a.id - b.id)
        .flatMap((m): RatedMatch[] => {
          if (!m.scores?.red || !m.scores.blue) return [];
          const side = (alliance: "Red" | "Blue") => m.teams.filter((t) => t.alliance === alliance && t.onField !== false).map((t) => t.teamNumber);
          const [red, blue] = [side("Red"), side("Blue")];
          return red.length === 2 && blue.length === 2 ? [{ red, blue, redParts: parts(m.scores.red), blueParts: parts(m.scores.blue) }] : [];
        }),
    );
}

/** What a team did over some weeks. */
export type Tally = {
  /** Wins, losses and ties at official events, then at scrimmages. */
  w: number[];
  /** Best total, auto and teleop OPR at any event. */
  o: number[] | null;
  /** Its latest scores and its opponents', newest first. */
  m: [us: number, them: number][];
};
/** Matches kept for a team's recent form. */
const LATEST = 5;

/** Adds what a team did later to what it did before. */
export function addTally(before: Tally | undefined, later: Tally): Tally {
  if (!before) return later;
  return {
    w: before.w.map((n, i) => n + later.w[i]),
    o: before.o && later.o ? before.o.map((n, i) => Math.max(n, later.o![i])) : (before.o ?? later.o),
    m: [...later.m, ...before.m].slice(0, LATEST),
  };
}

/**
 * Every team's results in a week. Qualification results come from each event's standings, which
 * already handle disqualifications. Those leave out playoffs and surrogate matches, so both are
 * counted from their scores.
 */
export function weekTallies(data: WeekData, kind: (e: WeekEvent) => "official" | "scrimmage" | null): Record<number, Tally> {
  const teams: Record<number, Tally> = {};
  for (const e of inOrder(data)) {
    const k = kind(e);
    const at = k && { official: 0, scrimmage: 3 }[k];
    const here: Record<number, Tally> = {};
    const of = (team: number) => (here[team] ??= { w: [0, 0, 0, 0, 0, 0], o: null, m: [] });
    for (const { teamNumber, stats } of e.teams) {
      if (!stats) continue;
      const t = of(teamNumber);
      if (stats.opr) t.o = [stats.opr.totalPointsNp, stats.opr.autoPoints, stats.opr.dcPoints];
      if (at !== null) [stats.wins, stats.losses, stats.ties].forEach((n, i) => (t.w[at + i] += n ?? 0));
    }
    for (const m of [...e.matches].sort((a, b) => a.id - b.id)) {
      const { red, blue } = m.scores ?? {};
      if (!red || !blue) continue;
      for (const { teamNumber, alliance, surrogate } of m.teams) {
        if (alliance === "Solo") continue;
        const [us, them] = alliance === "Red" ? [red.totalPoints, blue.totalPoints] : [blue.totalPoints, red.totalPoints];
        const t = of(teamNumber);
        t.m = [[us, them] as [number, number], ...t.m].slice(0, LATEST);
        if (at !== null && (m.tournamentLevel !== "Quals" || surrogate)) t.w[at + (us > them ? 0 : us < them ? 1 : 2)]++;
      }
    }
    for (const [team, t] of Object.entries(here)) teams[Number(team)] = addTally(teams[Number(team)], t);
  }
  return teams;
}

/** Each value's place among all of them, from 1. Equal values share a place. */
export function places(values: number[]): Map<number, number> {
  const out = new Map<number, number>();
  [...values].sort((a, b) => b - a).forEach((v, i) => out.has(v) || out.set(v, i + 1));
  return out;
}
