import type { FtcMatch } from "../ftcscout.ts";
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

type Score = { totalPointsNp: number; autoPoints: number; dcPoints: number; [rp: string]: number | boolean };
export type WeekEvent = DatedEvent & {
  name: string;
  type: string;
  remote: boolean;
  matches: { id: number; tournamentLevel: string; scores: { red?: Score | null; blue?: Score | null } | null; teams: { teamNumber: number; alliance: FtcMatch["teams"][number]["alliance"]; onField: boolean }[] }[];
};

/** `type`: the season's score type, such as "2026". `rp`: names of its bonus ranking points. */
export function weekQuery(season: number, type: string, rp: string[], week: Week): string {
  const score = `totalPointsNp autoPoints dcPoints ${rp.join(" ")}`;
  const fields = `code name type start end remote matches { id tournamentLevel scores { ... on MatchScores${type} { red { ${score} } blue { ${score} } } } teams { teamNumber alliance onField } }`;
  // The codes come from FTCScout's own list.
  return `{
    week: eventsSearch(season: ${season}, hasMatches: true, start: "${week.from}", end: "${week.to}", limit: 1000) { ${fields} }
    ${week.longer.map((code, i) => `e${i}: eventByCode(season: ${season}, code: ${JSON.stringify(code)}) { ${fields} }`).join("\n")}
  }`;
}

/** A week's scored matches between two full alliances, in the order they were played. */
export function weekMatches(data: { week: WeekEvent[]; [longer: string]: WeekEvent[] | WeekEvent | null }, rp: string[], counts: (e: WeekEvent) => boolean): RatedMatch[] {
  const { week, ...longer } = data;
  const events = [...week, ...(Object.values(longer) as (WeekEvent | null)[]).filter((e) => e !== null)];
  const parts = (s: Score): Parts => [s.totalPointsNp, s.autoPoints, s.dcPoints, ...rp.map((k) => (s[k] === true ? 1 : 0))];
  return events
    .filter((e) => !e.remote && counts(e))
    .sort((a, b) => a.start.localeCompare(b.start) || a.code.localeCompare(b.code))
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
