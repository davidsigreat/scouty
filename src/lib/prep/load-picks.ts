import "server-only";
import { loadPreview } from "@/lib/event/preview";
import type { NEvent } from "@/lib/event/types";
import type { PickTeam } from "./picks";

export type Picks = { teams: PickTeam[]; /** "EPA" or "npOPR". */ stat: string; /** Where the stats are from: this event, or a season. */ source: string; /** Set when they're from an earlier season, with a different game. */ oldSeason: string | null };

/** After fewer matches each than this, a team's numbers at the event say little. */
const ENOUGH_MATCHES = 3;

/** Stats to pick alliances by: this event's once teams have played a few matches, the season's before that. */
export async function loadPicks(ev: NEvent): Promise<Picks> {
  const ranks = new Map(ev.rankings.map((r) => [r.team, r]));
  const base = (team: PickTeam["team"]) => ({ rank: ranks.get(team)?.rank ?? null, record: ranks.get(team)?.record ?? null });
  const spots = ev.matches.filter((m) => m.level === "qual" && m.redScore !== null).reduce((n, m) => n + m.red.length + m.blue.length, 0);
  if (ev.chart && ev.teams.length && spots / ev.teams.length >= ENOUGH_MATCHES) {
    const stats = new Map(ev.chart.points.map((p) => [p.team, p.v]));
    const total = ev.chart.total;
    return {
      stat: ev.program === "frc" ? "EPA" : "npOPR",
      source: "this event",
      oldSeason: null,
      teams: ev.teams.map((t) => {
        const v = stats.get(t.number);
        return { team: t.number, name: t.name, ...base(t.number), v: { total: v?.[total] ?? null, auto: v?.auto ?? null, teleop: v?.teleop ?? null, endgame: v?.endgame ?? null } };
      }),
    };
  }
  const { rows, season, lastSeason, stat } = await loadPreview(ev);
  return { stat, source: `the ${season} season`, oldSeason: lastSeason ? season : null, teams: rows.map((r) => ({ team: r.team, name: r.name, rank: base(r.team).rank, record: base(r.team).record ?? r.record, v: r.v })) };
}
