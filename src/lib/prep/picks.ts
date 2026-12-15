import type { TeamId } from "@/lib/team-id";
import type { PrepKey, PrepStats } from "./predict.ts";

/** Alliance selection: which available team would help most (shared by server and browser). */

export type PickTeam = {
  team: TeamId;
  name: string;
  /** Qualification rank at the event, once there is one. */
  rank: number | null;
  record: string | null;
  v: PrepStats;
};
export type PartKey = Exclude<PrepKey, "total">;
export type PickSort = "fit" | PrepKey;

const PARTS: PartKey[] = ["auto", "teleop", "endgame"];

/** Share of teams at the event that are below this value, 0 to 1. */
function standing(all: PickTeam[], key: PartKey, value: number): number {
  const others = all.flatMap((t) => (t.v[key] === null ? [] : [t.v[key]!]));
  return others.length ? others.filter((x) => x < value).length / others.length : 0;
}

/** The part of the match where an alliance stands lowest among the event's teams. Null without stats. */
export function weakestPart(all: PickTeam[], alliance: PickTeam[]): PartKey | null {
  let worst: { key: PartKey; at: number } | null = null;
  for (const key of PARTS) {
    const own = alliance.flatMap((t) => (t.v[key] === null ? [] : [t.v[key]!]));
    if (!own.length) continue;
    const at = own.reduce((n, v) => n + standing(all, key, v), 0) / own.length;
    if (!worst || at < worst.at) worst = { key, at };
  }
  return worst?.key ?? null;
}

/** What a team is sorted by. "fit" is its total, with the alliance's weakest part counted twice. */
export function pickScore(t: PickTeam, sort: PickSort, weak: PartKey | null): number | null {
  if (sort !== "fit") return t.v[sort];
  return t.v.total === null ? null : t.v.total + (weak ? (t.v[weak] ?? 0) : 0);
}

/** Available teams, most useful first; teams without stats go last. */
export function rankPicks(all: PickTeam[], gone: TeamId[], sort: PickSort, weak: PartKey | null): PickTeam[] {
  return all
    .filter((t) => !gone.includes(t.team))
    .map((t) => ({ t, s: pickScore(t, sort, weak) ?? -Infinity }))
    .sort((a, b) => (a.s === b.s ? 0 : b.s - a.s))
    .map(({ t }) => t);
}
