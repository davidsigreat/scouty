import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { seasonLife } from "@/lib/ftc-life";
import { fetchJson } from "@/lib/http";
import { ftcTeam } from "@/lib/ftc-first";
import { ftcTeamEvents } from "./ftc-record";
import { frcSeasonFor } from "@/lib/seasons";
import { SB_FIRST_YEAR, sbTeamYear, STATBOTICS_API } from "@/lib/statbotics";
import type { TeamHistory } from "./history-types";

type RawMatch = {
  key: string;
  status?: string;
  time?: number | null;
  predicted_time?: number | null;
  display_name?: string;
  match_name?: string;
  pre_epas?: Record<string, Record<string, number | undefined> | undefined>;
};
type RawEvent = { event: string; type?: string; event_name?: string; team_name?: string };

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/**
 * A team's EPA going into each official match of a season, then where it stands now. Null if it has
 * no matches. Offseason events are left out: Statbotics restarts each one from the official EPA and
 * doesn't count it afterwards, so they would show as jumps that never happened.
 */
export async function frcHistory(team: number, year: number): Promise<TeamHistory | null> {
  "use cache: remote";
  cacheLife(seasonLife(year < frcSeasonFor(new Date())));
  cacheTag(`frc-team:${team}`);
  if (year < SB_FIRST_YEAR) return null;
  const [matches, events, now] = await Promise.all([
    fetchJson<RawMatch[]>("Statbotics", `${STATBOTICS_API}/matches?team=${team}&year=${year}&limit=1000`, {}, 15_000),
    fetchJson<RawEvent[]>("Statbotics", `${STATBOTICS_API}/team_events?team=${team}&year=${year}`, {}, 8000),
    sbTeamYear(team, year),
  ]);
  const eventName = new Map((events ?? []).map((e) => [e.event, e.event_name ?? e.event]));
  const unofficial = new Set((events ?? []).filter((e) => e.type === "offseason" || e.type === "preseason").map((e) => e.event));
  const at = (m: RawMatch) => m.time ?? m.predicted_time ?? 0;
  const points = (matches ?? [])
    .filter((m) => m.status === "Completed" && !unofficial.has(m.key.split("_")[0]) && num(m.pre_epas?.[team]?.epa) !== null)
    .sort((a, b) => at(a) - at(b))
    .map((m) => {
      const e = m.pre_epas![team]!;
      const eventKey = m.key.split("_")[0];
      return {
        label: `Before ${m.display_name ?? m.match_name ?? m.key.split("_")[1]}`,
        event: eventName.get(eventKey) ?? eventKey,
        v: { epa: num(e.epa), auto: num(e.auto_epa), teleop: num(e.teleop_epa), endgame: num(e.endgame_epa) } as Record<string, number | null>,
      };
    });
  if (!points.length) return null;
  if (now && now.total !== null) {
    points.push({ label: "After the last official match", event: points[points.length - 1].event, v: { epa: now.total, auto: now.auto, teleop: now.teleop, endgame: now.endgame } });
  }
  return { team, name: events?.[0]?.team_name ?? "", points };
}

/** A team's OPR at each event of a season, in date order. Null if it has none yet. */
export async function ftcHistory(team: number, season: number): Promise<TeamHistory | null> {
  const t = await ftcTeam(team, season);
  if (!t) return null;
  const points = (await ftcTeamEvents(t)).flatMap(({ event, loaded }) => {
    const v = loaded?.rankings.find((r) => r.team === team)?.values;
    return v && v.npopr !== null ? [{ label: event.name, event: "", v: { npopr: v.npopr, auto: v.auto, teleop: v.teleop } }] : [];
  });
  return points.length ? { team, name: t.name, points } : null;
}
