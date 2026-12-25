import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { ftcEventKind } from "@/lib/events/kind";
import { ftcLife, LIVE_LIFE } from "@/lib/ftc-life";
import { gql } from "@/lib/ftcscout";
import { ftcSeasonFor, ftcSeasonTypeSuffix } from "@/lib/seasons";
import type { RecentMatch } from "@/lib/prep/predict";
import type { WLT } from "./record";

/** Events that don't count toward a season record, like FRC offseason events. */
const UNOFFICIAL = new Set(["Scrimmage", "OffSeason", "PracticeDay", "DemoExhibition", "Workshop", "Kickoff", "VolunteerSignup"]);
/** Since 2026-27 many scrimmages are filed as "NonAdvancement"; ftcEventKind tells them apart by name. */
const isScrimmage = (e: { type: string; name: string }) => ftcEventKind(e.type, e.name).code === "SC";

/** Whether an event counts toward a team's season. */
export const isOfficialFtc = (e: { type: string; name: string }) => !UNOFFICIAL.has(e.type) && !isScrimmage(e);

type Score = { totalPoints: number };
type Opr = { totalPointsNp: number; autoPoints: number; dcPoints: number };
type RawTeam = {
  name: string;
  events: { eventCode: string; event: { type: string; name: string; start: string; end: string }; stats: (Partial<WLT> & { opr?: Opr | null }) | null }[];
  matches: {
    eventCode: string;
    alliance: string;
    surrogate: boolean;
    match: { id: number; actualStartTime: string | null; scheduledStartTime: string | null; tournamentLevel: string; hasBeenPlayed: boolean; scores: { red?: Score; blue?: Score } | null };
  }[];
};

/**
 * Qualification results come from each event's standings, which already handle disqualifications.
 * Those leave out playoffs and surrogate matches, so both are counted from their scores. (FRC's
 * records, from Statbotics, count surrogate matches too.)
 */
function countRecord(t: RawTeam, counts: (e: RawTeam["events"][number]["event"]) => boolean): WLT | null {
  const counted = new Set(t.events.filter((e) => counts(e.event)).map((e) => e.eventCode));
  const r: WLT = { wins: 0, losses: 0, ties: 0 };
  for (const e of t.events) {
    if (!counted.has(e.eventCode)) continue;
    r.wins += e.stats?.wins ?? 0;
    r.losses += e.stats?.losses ?? 0;
    r.ties += e.stats?.ties ?? 0;
  }
  for (const { eventCode, alliance, surrogate, match: m } of t.matches) {
    const { red, blue } = m.scores ?? {};
    if (!counted.has(eventCode) || (m.tournamentLevel === "Quals" && !surrogate) || !m.hasBeenPlayed || !red || !blue) continue;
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
            name
            events(season: $s) { eventCode event { type name start end } stats { ... on TeamEventStats${type} { wins losses ties opr { totalPointsNp autoPoints dcPoints } } } }
            matches(season: $s) {
              eventCode alliance surrogate
              match { id actualStartTime scheduledStartTime tournamentLevel hasBeenPlayed scores { ... on MatchScores${type} { red { totalPoints } blue { totalPoints } } } }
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

export type FtcSeasonSummary = {
  name: string;
  /** Over the season's official in-person events, playoffs included. Null if it hasn't played. */
  record: WLT | null;
  /** Over its scrimmages, which don't count toward `record`. Null if it hasn't played any. */
  scrimmages: WLT | null;
  /** Best of each OPR at any event, like FTCScout's season stats. Null without any. */
  best: { npopr: number; auto: number; teleop: number } | null;
  /** Latest matches, newest first. */
  recent: RecentMatch[];
};

function bestOpr(t: RawTeam): FtcSeasonSummary["best"] {
  const all = t.events.flatMap((e) => (e.stats?.opr ? [e.stats.opr] : []));
  if (!all.length) return null;
  const top = (k: keyof Opr) => Math.max(...all.map((o) => o[k]));
  return { npopr: top("totalPointsNp"), auto: top("autoPoints"), teleop: top("dcPoints") };
}

function recentMatches(t: RawTeam): RecentMatch[] {
  const at = (m: RawTeam["matches"][number]["match"]) => m.actualStartTime ?? m.scheduledStartTime ?? "";
  return t.matches
    .filter((x) => x.match.hasBeenPlayed && x.match.scores?.red && x.match.scores.blue)
    .sort((a, b) => at(b.match).localeCompare(at(a.match)) || b.match.id - a.match.id)
    .slice(0, 5)
    .map(({ alliance, match }) => {
      const { red, blue } = match.scores as { red: Score; blue: Score };
      const [us, them] = alliance === "Red" ? [red.totalPoints, blue.totalPoints] : [blue.totalPoints, red.totalPoints];
      return { us, them, result: us > them ? "W" : us < them ? "L" : "T" };
    });
}

/** A team's record, best OPRs and latest matches in a season. Null if FTCScout doesn't know the team. */
export async function ftcSeasonSummary(team: number, season: number): Promise<FtcSeasonSummary | null> {
  "use cache: remote";
  cacheTag(`ftc-team:${team}`);
  const raw = await batchedTeam(team, season);
  const now = new Date();
  cacheLife(raw ? ftcLife(raw.events.map((e) => ({ ...e.event, noResults: !e.stats })), season < ftcSeasonFor(now), now.getTime()) : LIVE_LIFE);
  return raw && { name: raw.name, record: countRecord(raw, isOfficialFtc), scrimmages: countRecord(raw, isScrimmage), best: bestOpr(raw), recent: recentMatches(raw) };
}

export async function ftcSeasonRecord(team: number, season: number): Promise<WLT | null> {
  return (await ftcSeasonSummary(team, season))?.record ?? null;
}
