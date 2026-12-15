import "server-only";
import { allianceAward } from "@/lib/event/awards";
import { loadFrcEvent } from "@/lib/event/frc";
import { loadFtcEvent } from "@/lib/event/ftc";
import { ftcEventKind } from "@/lib/events/kind";
import { ftcTeam } from "@/lib/ftcscout";
import { currentSeasons } from "@/lib/seasons";
import { tbaTeamEvents } from "@/lib/tba";
import { isOfficialFtc } from "./ftc-record";
import { frcHistory } from "./history";
import { bestEvent, countAwards, eventResult, type RecapEvent } from "./recap-pick";
import { teamSummary } from "./summary";
import type { TeamSummary } from "./summary-types";

export type Recap = {
  team: TeamSummary;
  /** Official events with results. */
  events: number;
  best: { name: string; result: string } | null;
  awards: string[];
  /** The main stat at the start and end of the season. */
  growth: { label: string; from: number; to: number } | null;
  /** More events are still to come. */
  ongoing: boolean;
};

/** EPA before each match, or npOPR at each official event (scrimmages aren't a measure of growth). */
async function statOverSeason(program: "frc" | "ftc", number: number, season: number): Promise<number[]> {
  const values =
    program === "frc"
      ? ((await frcHistory(number, season))?.points ?? []).map((p) => p.v.epa)
      : ((await ftcTeam(number, season))?.events ?? [])
          .filter((e) => isOfficialFtc(e.event))
          .sort((a, b) => a.event.start.localeCompare(b.event.start))
          .map((e) => e.stats?.opr?.totalPointsNp);
  return values.filter((v): v is number => typeof v === "number");
}

/** A team's season in a few numbers. Null if it has no results that season. Throws if a source fails. */
export async function teamRecap(program: "frc" | "ftc", number: number, season: number): Promise<Recap | null> {
  const [team, values, { today, ftc }] = await Promise.all([
    teamSummary(program, number, season),
    statOverSeason(program, number, season).catch(() => []),
    currentSeasons(),
  ]);
  if (!team || (!team.record && !team.stat)) return null;

  const list =
    program === "frc"
      ? (await tbaTeamEvents(number, season)).filter((e) => e.event_type >= 0 && e.event_type < 99).map((e) => ({ id: e.key, start: e.start_date }))
      : ((await ftcTeam(number, season))?.events ?? [])
          .filter((e) => isOfficialFtc(e.event) && !ftcEventKind(e.event.type, e.event.name).noMatches)
          .map((e) => ({ id: e.eventCode, start: e.event.start }));
  const started = list.filter((e) => e.start.slice(0, 10) <= today);
  const loaded = await Promise.all(started.map((e) => (program === "frc" ? loadFrcEvent(e.id) : loadFtcEvent(season, e.id))));
  const events = loaded.flatMap((ev): RecapEvent[] => {
    if (!ev) return [];
    const won = ev.awards.filter((a) => a.recipients.some((r) => r.team === number)).map((a) => a.name);
    const finishes = won.map(allianceAward);
    const rank = ev.rankings.find((r) => r.team === number)?.rank ?? null;
    if (rank === null && !won.length) return [];
    return [
      {
        name: ev.name,
        finish: finishes.includes("winner") ? "winner" : finishes.includes("finalist") ? "finalist" : null,
        rank,
        teams: ev.rankings.length,
        awards: won.filter((_, i) => finishes[i] === null),
      },
    ];
  });

  const best = bestEvent(events);
  return {
    team,
    events: events.length,
    best: best && { name: best.name, result: eventResult(best) },
    awards: countAwards(events),
    growth: values.length > 1 ? { label: program === "frc" ? "EPA" : "npOPR", from: values[0], to: values[values.length - 1] } : null,
    // FTC events are often announced late, so its season counts as running until the next one starts.
    ongoing: program === "ftc" ? season === ftc : started.length < list.length,
  };
}
