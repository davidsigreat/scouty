import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { gql } from "@/lib/ftcscout";
import { ftcSeasonTypeSuffix } from "@/lib/seasons";
import type { WLT } from "./record";

/** Events that don't count toward a season record, like FRC offseason events. */
const UNOFFICIAL = new Set(["Scrimmage", "OffSeason", "PracticeDay", "DemoExhibition", "Workshop", "Kickoff", "VolunteerSignup"]);

type Score = { totalPoints: number };
type RawTeam = {
  events: { eventCode: string; event: { type: string }; stats: Partial<WLT> | null }[];
  matches: {
    eventCode: string;
    alliance: string;
    surrogate: boolean;
    match: { tournamentLevel: string; hasBeenPlayed: boolean; scores: { red?: Score; blue?: Score } | null };
  }[];
};

/**
 * Qualification results come from each event's standings, which already handle disqualifications.
 * Those leave out playoffs and surrogate matches, so both are counted from their scores. (FRC's
 * records, from Statbotics, count surrogate matches too.)
 */
function countRecord(t: RawTeam): WLT | null {
  const official = new Set(t.events.filter((e) => !UNOFFICIAL.has(e.event.type)).map((e) => e.eventCode));
  const r: WLT = { wins: 0, losses: 0, ties: 0 };
  for (const e of t.events) {
    if (!official.has(e.eventCode)) continue;
    r.wins += e.stats?.wins ?? 0;
    r.losses += e.stats?.losses ?? 0;
    r.ties += e.stats?.ties ?? 0;
  }
  for (const { eventCode, alliance, surrogate, match: m } of t.matches) {
    const { red, blue } = m.scores ?? {};
    if (!official.has(eventCode) || (m.tournamentLevel === "Quals" && !surrogate) || !m.hasBeenPlayed || !red || !blue) continue;
    const diff = (red.totalPoints - blue.totalPoints) * (alliance === "Red" ? 1 : -1);
    if (diff > 0) r.wins++;
    else if (diff < 0) r.losses++;
    else r.ties++;
  }
  return r.wins + r.losses + r.ties ? r : null;
}

/** Teams per request: FTCScout takes about 2 s for this many. */
const BATCH = 17;
type Batch = { numbers: Set<number>; result: Promise<Record<string, RawTeam | null>> };
const open = new Map<number, Batch>();

/** Records asked for within a moment of each other (a page of teams) share requests. */
async function batchedTeam(team: number, season: number): Promise<RawTeam | null> {
  let batch = open.get(season);
  if (!batch || batch.numbers.size >= BATCH) {
    const numbers = new Set<number>();
    const type = `${season}${ftcSeasonTypeSuffix(season)}`;
    const created: Batch = {
      numbers,
      result: new Promise((r) => setTimeout(r, 60)).then(() => {
        if (open.get(season) === created) open.delete(season);
        // Numbers are validated integers, so they're safe to put in the query.
        const teams = [...numbers].map(
          (n) => `t${n}: teamByNumber(number: ${n}) {
            events(season: $s) { eventCode event { type } stats { ... on TeamEventStats${type} { wins losses ties } } }
            matches(season: $s) {
              eventCode alliance surrogate
              match { tournamentLevel hasBeenPlayed scores { ... on MatchScores${type} { red { totalPoints } blue { totalPoints } } } }
            }
          }`,
        );
        return gql<Record<string, RawTeam | null>>(`query($s: Int!) { ${teams.join(" ")} }`, { s: season });
      }),
    };
    batch = created;
    open.set(season, batch);
  }
  batch.numbers.add(team);
  return (await batch.result)[`t${team}`] ?? null;
}

/** A team's record over a season's official in-person events, playoffs included. Null if it hasn't played. */
export async function ftcSeasonRecord(team: number, season: number): Promise<WLT | null> {
  "use cache: remote";
  cacheLife("hours");
  cacheTag(`ftc-team:${team}`);
  const raw = await batchedTeam(team, season);
  return raw && countRecord(raw);
}
