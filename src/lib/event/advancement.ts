import type { TeamId } from "../team-id.ts";
import type { FtcAdvSlot } from "../worlds/build.ts";
import type { TeamCol, TeamRow } from "./team-table.ts";
import type { NEvent } from "./types.ts";

/** How FTC teams advance from an event, from what FIRST publishes. Pure, so it can be tested. */

/** The earliest season FIRST lists who advanced from each event. */
export const ADVANCEMENT_FIRST = 2022;
/** From this season teams advance by points. Before, by a fixed order of awards and playoff results. */
export const POINTS_FIRST = 2025;

/** Types of event that send teams on: qualifiers, super qualifiers, league tournaments and championships. */
const SENDS_ON = new Set(["QL", "SQ", "LT", "CH"]);

/** Whether an event has an Advancement tab. Its address holds the season: "/ftc/event/2026/USHICMP". */
export function hasAdvancement(ev: Pick<NEvent, "program" | "kind" | "basePath">): boolean {
  return ev.program === "ftc" && SENDS_ON.has(ev.kind.code) && Number(ev.basePath.split("/")[3]) >= ADVANCEMENT_FIRST;
}

/** Points in FIRST's order: total, judged awards, playoffs, alliance selection, qualification, then tiebreakers. */
export type RawPoints = { team: number; points: number[] };
export type Advancement = {
  /** The event teams go on to: a code, or words for several. Null if none is set. */
  to: string | null;
  /** How many teams can advance. */
  slots: number;
  /** How many of those go to Worlds (the rest go to Premier Events). */
  reserved: number;
  /** Teams known to have a Worlds spot, including ones moved up after others declined. */
  worlds?: number[];
  /** Who advanced, in order. Empty before it's posted. */
  line: FtcAdvSlot[];
  /** Every team's points, best first, ties already broken. Empty before they're posted. */
  points: RawPoints[];
};

export type AdvStatus = "worlds" | "premier" | "advanced" | "declined" | "already";
export const ADV_LABEL: Record<AdvStatus, string> = {
  worlds: "Worlds",
  premier: "Premier Event",
  advanced: "Advanced",
  declined: "Declined",
  already: "Already qualified",
};
export const isAdvancing = (s: AdvStatus | undefined): boolean => s === "worlds" || s === "premier" || s === "advanced";

/**
 * What became of each team in line. A championship's first spots are for Worlds and the rest for
 * Premier Events; a team that declined or already had a spot doesn't use one up.
 */
export function statuses(a: Pick<Advancement, "line" | "reserved" | "worlds">): Map<TeamId, AdvStatus> {
  const out = new Map<TeamId, AdvStatus>();
  let taken = 0;
  for (const s of a.line) {
    if (s.team === null || out.has(s.team)) continue;
    if (s.status === "ALREADY_ADVANCING") out.set(s.team, "already");
    else if (s.status !== "FIRST") continue;
    else if (s.declined) out.set(s.team, "declined");
    else {
      taken++;
      out.set(s.team, a.reserved === 0 ? "advanced" : taken <= a.reserved || a.worlds?.includes(s.team) ? "worlds" : "premier");
    }
  }
  return out;
}

const points = (key: string, label: string, max: number, title: string): TeamCol => ({ key, label, kind: "number", digits: 0, max, title });

/** The most a team can earn: 60 for awards, 40 for playoffs, 20 for its alliance and 16 for its rank. */
export const POINT_COLS: TeamCol[] = [
  { key: "rank", label: "#", kind: "number", digits: 0, asc: true, title: "Place by advancement points, ties broken" },
  { key: "team", label: "Team", kind: "team", asc: true },
  points("total", "Total", 136, "Advancement points"),
  { key: "result", label: "Result", kind: "text", asc: true },
  { key: "qualRank", label: "Qual rank", kind: "seed", asc: true, title: "Rank after qualification matches" },
  points("qual", "Quals", 16, "Points for qualification rank, 2 to 16"),
  points("alliance", "Alliance", 20, "Points for being picked: 21 minus the alliance's number"),
  points("playoff", "Playoffs", 40, "Points for playoff finish: 40, 20, 10 or 5"),
  points("award", "Awards", 60, "Points for judged team awards"),
];

/** One row per team with points, in FIRST's order. */
export function pointRows(ev: Pick<NEvent, "teams" | "rankings">, a: Advancement): TeamRow[] {
  const names = new Map(ev.teams.map((t) => [t.number, t.name]));
  const ranks = new Map(ev.rankings.map((r) => [r.team, r.rank]));
  const status = statuses(a);
  return a.points.map(({ team, points: [total, award, playoff, alliance, qual] }, i) => {
    const s = status.get(team);
    return {
      team,
      name: names.get(team) ?? "",
      on: isAdvancing(s),
      v: { rank: i + 1, total, result: s ? ADV_LABEL[s] : null, qualRank: ranks.get(team) ?? null, qual, alliance, playoff, award },
    };
  });
}

export type OrderRow = { team: number; status: AdvStatus; reasons: string[] };

/** Before points: each team in line once, with everything that qualified it, first reason first. */
export function orderRows(a: Advancement): OrderRow[] {
  const status = statuses(a);
  const rows = new Map<number, OrderRow>();
  for (const s of a.line) {
    const st = s.team === null ? undefined : status.get(s.team);
    if (s.team === null || !st) continue;
    const row = rows.get(s.team) ?? { team: s.team, status: st, reasons: [] };
    const why = s.criteria?.replace(/^\[Optional\]\s*/, "");
    if (why && !row.reasons.includes(why)) row.reasons.push(why);
    rows.set(s.team, row);
  }
  return [...rows.values()];
}
