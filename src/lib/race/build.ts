/** The FRC race to Worlds: who has a spot, who would get one by points right now, and how far off the rest are. Pure, so it can be tested. */
import type { FrcEventInfo, WorldsSeason } from "../worlds/build.ts";
import { COUNTED_EVENTS, directSpots, type RaceRules } from "./rules.ts";

/** What The Blue Alliance's regional and district rankings share. */
export type PointsRow = { team_key: string; rank: number; point_total: number; single_event_bonus?: number; event_points: { event_key: string }[] | null };

export type RaceTeam = {
  n: number;
  name: string;
  /** State or province, else country. */
  from: string;
  rank: number;
  points: number;
  /** Points added for a second regional it hasn't played, included in `points`. */
  projected: number;
  /** Events played that count for points. */
  played: number;
  /** Events still to come that can add points. Null if unknown. */
  left: number | null;
  /** "line": would get a spot by points right now. "out": wouldn't. */
  status: "in" | "declined" | "line" | "out";
  /** How its spot was earned. */
  how: string;
};

export type RaceBoard = {
  /** "pool" for regional teams, or a district such as "fim". */
  key: string;
  title: string;
  /** Worlds spots, not counting Hall of Fame teams. Null if not announced. */
  spots: number | null;
  /** Spots taken so far. */
  taken: number;
  /** Spots still to be won at regionals. */
  direct: number;
  /** Spots left to give out by points. Null if there's no telling. */
  open: number | null;
  /** Points of the last team in line for one of those. */
  line: number | null;
  /** "before": nobody has points from an event yet. */
  state: "before" | "on" | "over";
  /** When its first event starts, and the last one ends. */
  start: string | null;
  end: string | null;
  teams: RaceTeam[];
};

export type RaceInput = {
  rules: RaceRules | null;
  pool: PointsRow[];
  districts: { key: string; name: string; rows: PointsRow[] }[];
  events: FrcEventInfo[];
  worlds: WorldsSeason;
  /** Events each team is signed up for, of those that aren't over. Null if it didn't load. */
  upcoming: Record<number, string[]> | null;
  lookup: (n: number) => { name: string; state: string | null; country: string | null } | undefined;
  today: string;
};

const REGIONAL = 0;
const DISTRICT = 1;
const DISTRICT_CHAMPIONSHIPS = [2, 5];

const numberOf = (key: string) => Number(key.replace(/^frc/, ""));

export function buildRace(p: RaceInput): RaceBoard[] {
  const over = p.worlds.worlds !== null && p.worlds.worlds.slice(0, 10) <= p.today;
  // Hall of Fame teams don't use up a spot.
  const free = new Set(p.rules?.prequalified ?? []);
  const spots = new Map<number, { how: string; declined: boolean; from: string }>();
  for (const g of p.worlds.groups) {
    for (const t of g.teams) {
      if (g.key === "pre" || t.how === "Hall of Fame") free.add(t.n);
      spots.set(t.n, { how: t.how || g.title, declined: t.status === "declined", from: g.key });
    }
  }

  const board = (key: string, title: string, rows: PointsRow[], total: number | null, events: FrcEventInfo[], counts: (e: FrcEventInfo) => boolean): RaceBoard => {
    const counted = new Set(events.filter(counts).map((e) => e.key));
    const teams = rows
      .filter((r) => Number.isInteger(numberOf(r.team_key)))
      .sort((a, b) => a.rank - b.rank)
      .map((r): RaceTeam => {
        const n = numberOf(r.team_key);
        const info = p.lookup(n);
        const keys = (r.event_points ?? []).map((e) => e.event_key);
        const played = keys.filter((k) => counted.has(k)).length;
        const signedUp = p.upcoming && (p.upcoming[n] ?? []).filter((k) => counted.has(k) && !keys.includes(k)).length;
        const spot = spots.get(n);
        return {
          n,
          name: info?.name ?? "",
          from: info?.state || info?.country || "",
          rank: r.rank,
          points: r.point_total,
          projected: r.single_event_bonus ?? 0,
          played,
          left: signedUp === null ? null : Math.min(signedUp, Math.max(0, COUNTED_EVENTS - played)),
          status: spot?.declined ? "declined" : spot || free.has(n) ? "in" : "out",
          how: spot && !spot.declined ? spot.how : free.has(n) ? "Hall of Fame" : "",
        };
      });

    const taken = teams.filter((t) => t.status === "in" && !free.has(t.n)).length;
    // A regional's spots stay open until who won them is posted.
    const given = new Set([...spots.values()].map((s) => s.from));
    const direct = key === "pool" && !over ? events.filter((e) => !given.has(e.key)).reduce((n, e) => n + directSpots(e.country), 0) : 0;
    const state = over ? "over" : teams.some((t) => t.played) ? "on" : "before";
    const open = total === null ? null : over ? 0 : Math.max(0, total - taken - direct);
    let line: number | null = null;
    if (open && state === "on") {
      for (const t of teams.filter((t) => t.status === "out" && t.played).slice(0, open)) {
        t.status = "line";
        line = t.points;
      }
    }
    const dates = events.map((e) => [e.start, e.end] as const);
    return {
      key,
      title,
      spots: total,
      taken,
      direct,
      open,
      line,
      state,
      start: dates.map(([s]) => s).sort()[0] ?? null,
      end: dates.map(([, e]) => e).sort().at(-1) ?? null,
      teams,
    };
  };

  return [
    board("pool", "Regional teams", p.pool, p.rules?.regional ?? null, p.events.filter((e) => e.type === REGIONAL), () => true),
    ...p.districts
      .map((d) => {
        const code = d.key.slice(4);
        const own = p.events.filter((e) => e.district === d.key && (e.type === DISTRICT || DISTRICT_CHAMPIONSHIPS.includes(e.type)));
        return board(code, d.name, d.rows, p.rules?.districts[code] ?? null, own, (e) => e.type === DISTRICT);
      })
      .sort((a, b) => a.title.replace(/^(FIRST|NE FIRST) (in )?/, "").localeCompare(b.title.replace(/^(FIRST|NE FIRST) (in )?/, ""))),
  ];
}

/** Points above (+) or below (-) the line. Null without one, or for a team that isn't racing for a spot anymore. */
export const gapOf = (b: Pick<RaceBoard, "line">, t: Pick<RaceTeam, "status" | "points">): number | null => (b.line === null || t.status === "in" || t.status === "declined" ? null : t.points - b.line);

export function raceTeam(boards: RaceBoard[], n: number): { board: RaceBoard; team: RaceTeam } | null {
  for (const board of boards) {
    const team = board.teams.find((t) => t.n === n);
    if (team) return { board, team };
  }
  return null;
}

/** A team in a list of every group's. */
export type FoundTeam = Omit<RaceTeam, "from"> & { group: string };
export type RaceIndex = {
  /** Each group's name, and its line while it has one. */
  groups: Record<string, string>;
  lines: Record<string, number | null>;
  teams: FoundTeam[];
};

/**
 * Every group's teams in one list. Points can't be compared between groups (a District Championship's
 * count three times), so they go by place in their group for each spot it has: 42nd for 83 spots
 * comes with 125th for 249.
 */
export function raceIndex(boards: RaceBoard[]): RaceIndex {
  const known = boards.every((b) => b.spots);
  const teams = boards.flatMap((b) => {
    const per = (known ? b.spots : b.teams.length) || 1;
    return b.teams.map(({ n, name, rank, points, projected, played, left, status, how }) => ({ at: rank / per, t: { n, name, rank, points, projected, played, left, status, how, group: b.key } }));
  });
  return {
    groups: Object.fromEntries(boards.map((b) => [b.key, b.title])),
    lines: Object.fromEntries(boards.map((b) => [b.key, b.line])),
    teams: teams.sort((a, b) => a.at - b.at || a.t.n - b.t.n).map(({ t }) => t),
  };
}

/** The groups' numbers put together. */
export function raceTotals(boards: RaceBoard[]): Pick<RaceBoard, "spots" | "taken" | "direct" | "open" | "state" | "start"> {
  const sum = (of: (b: RaceBoard) => number | null) => boards.reduce<number | null>((n, b) => (n === null || of(b) === null ? null : n + of(b)!), 0);
  return {
    spots: sum((b) => b.spots),
    taken: sum((b) => b.taken) ?? 0,
    direct: sum((b) => b.direct) ?? 0,
    open: sum((b) => b.open),
    state: boards.every((b) => b.state === "over") ? "over" : boards.every((b) => b.state === "before") ? "before" : "on",
    start: boards.flatMap((b) => b.start ?? []).sort()[0] ?? null,
  };
}

/** Whether a team fits a search, by the start of its number or any part of its name. */
export function isFound(t: { n: number; name: string }, find: string): boolean {
  const q = find.trim().toLowerCase();
  return !q || String(t.n).startsWith(q) || t.name.toLowerCase().includes(q);
}

/** Teams outside `group` that fit a search, the one with exactly that number first. */
export function findElsewhere(index: RaceIndex, group: string, find: string): FoundTeam[] {
  const exact = find.trim();
  if (!exact) return [];
  return index.teams.filter((t) => t.group !== group && isFound(t, find)).sort((a, b) => Number(String(b.n) === exact) - Number(String(a.n) === exact));
}
