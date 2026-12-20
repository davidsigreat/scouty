import { compareTeams, type TeamId } from "../team-id.ts";
import type { NEvent } from "./types.ts";

/** An event's teams as a sortable table (shared by server and browser). */

export type TeamCol = {
  key: string;
  label: string;
  kind: "team" | "text" | "number" | "record" | "seed";
  digits?: number;
  signed?: boolean;
  /** Colored by how each team compares with the others. */
  tint?: boolean;
  /** Direction of the first click: low to high for ranks and names, high to low for stats. */
  asc?: boolean;
  title?: string;
  /** Draws a bar behind the number, full at this value. */
  max?: number;
};
export type TeamRow = { team: TeamId; name: string; /** Stands out from the other rows. */ on?: boolean; v: Record<string, number | string | null> };

const TEAM: TeamCol = { key: "team", label: "Team", kind: "team", asc: true };
const RANK: TeamCol = { key: "rank", label: "#", kind: "number", digits: 0, asc: true, title: "Rank after qualification matches" };
const RECORD: TeamCol = { key: "record", label: "W-L-T", kind: "record", title: "Sorts by share of matches won" };
const LOCATION: TeamCol = { key: "location", label: "Location", kind: "text", asc: true };
const ROOKIE: TeamCol = { key: "rookie", label: "Rookie", kind: "number", digits: 0, asc: true, title: "First season" };
const ALLIANCE: TeamCol = { key: "alliance", label: "Alliance", kind: "seed", asc: true, title: "Playoff alliance" };
const AWARDS: TeamCol = { key: "awards", label: "Awards", kind: "number", digits: 0, title: "Awards won at this event" };

export type TeamTableView = "rankings" | "teams" | "combined";

export function teamCols(ev: Pick<NEvent, "rankCols">, view: TeamTableView): TeamCol[] {
  const stats = ev.rankCols.map((c): TeamCol => ({ key: c.key, label: c.label, kind: "number", digits: c.digits, signed: c.signed, tint: c.leader }));
  if (view === "rankings") return [RANK, TEAM, RECORD, ...stats];
  if (view === "combined") return [RANK, TEAM, RECORD, ...stats, ALLIANCE, AWARDS, ROOKIE, LOCATION];
  const lead = stats.find((c) => c.tint);
  return [TEAM, LOCATION, ROOKIE, { ...RANK, label: "Rank" }, ...(lead ? [{ ...lead, tint: false }] : []), ALLIANCE, AWARDS];
}

/** One row per team, with only what `cols` shows. The rankings view leaves out teams without a rank. */
export function teamRows(ev: Pick<NEvent, "teams" | "rankings" | "alliances" | "awards">, cols: TeamCol[], view: TeamTableView): TeamRow[] {
  const info = new Map(ev.teams.map((t) => [t.number, t]));
  const ranked = new Map(ev.rankings.map((r) => [r.team, r]));
  const seed = new Map(ev.alliances.flatMap((a) => [...a.teams, ...(a.backup ? [a.backup] : [])].map((t) => [t, a.seed] as const)));
  const awards = new Map<TeamId, number>();
  for (const a of ev.awards) for (const r of a.recipients) if (r.team) awards.set(r.team, (awards.get(r.team) ?? 0) + 1);

  const ids = view === "rankings" ? [...ranked.keys()] : [...new Set([...info.keys(), ...ranked.keys()])];
  return ids.map((team) => {
    const t = info.get(team);
    const r = ranked.get(team);
    const all: TeamRow["v"] = {
      ...r?.values,
      rank: r?.rank ?? null,
      record: r?.record ?? null,
      location: t?.location || null,
      rookie: t?.rookieYear ?? null,
      alliance: seed.get(team) ?? null,
      awards: awards.get(team) ?? null,
    };
    return { team, name: t?.name ?? "", v: Object.fromEntries(cols.filter((c) => c.kind !== "team").map((c) => [c.key, all[c.key] ?? null])) };
  });
}

/** "8-3-1" -> the share of matches won, ties counting half. Null if none were played. */
export function winRate(record: string): number | null {
  const [w, l, t] = record.split("-").map(Number);
  const played = w + l + t;
  return played > 0 ? (w + t / 2) / played : null;
}

/** Sorted by one column. Teams without a value always come last, and equal ones stay in rank order. */
export function sortTeams(rows: TeamRow[], col: TeamCol, asc: boolean): TeamRow[] {
  const rank = (r: TeamRow) => (typeof r.v.rank === "number" ? r.v.rank : Infinity);
  const byRank = (a: TeamRow, b: TeamRow) => (rank(a) === rank(b) ? 0 : rank(a) - rank(b)) || compareTeams(a.team, b.team);
  const dir = asc ? 1 : -1;
  if (col.kind === "team") return [...rows].sort((a, b) => dir * compareTeams(a.team, b.team));
  const value = (r: TeamRow) => {
    const v = r.v[col.key] ?? null;
    return col.kind === "record" && typeof v === "string" ? winRate(v) : v;
  };
  return [...rows].sort((a, b) => {
    const [x, y] = [value(a), value(b)];
    if (x === null || y === null) return x === y ? byRank(a, b) : x === null ? 1 : -1;
    const diff = typeof x === "string" ? x.localeCompare(String(y)) : x - Number(y);
    return dir * diff || byRank(a, b);
  });
}
