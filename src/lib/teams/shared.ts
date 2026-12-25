import "server-only";
import { matchRow } from "@/lib/event/match-row";
import { toMatch } from "@/lib/event/frc";
import { gql } from "@/lib/ftcscout";
import { currentSeasons, FTC_FIRST_SEASON, ftcSeasonLabel, ftcSeasonTypeSuffix } from "@/lib/seasons";
import { sortMatches, tbaAllTeamEvents, tbaTeam, tbaTeamMatches } from "@/lib/tba";
import type { SharedEvent, SharedHistory } from "./shared-types";

type Loaded = SharedHistory & { /** One of the teams is at an event around now, so scores may be changing. */ busy: boolean };

const DAY = 86_400_000;
const around = (e: { start: string; end: string }, today: string) => {
  const now = Date.parse(today);
  return Date.parse(e.start.slice(0, 10)) - DAY <= now && now <= Date.parse(e.end.slice(0, 10)) + 3 * DAY;
};
const newestFirst = (a: SharedEvent, b: SharedEvent) => b.start.localeCompare(a.start);

/** Requests to The Blue Alliance at a time: two old teams can share 25 seasons. */
const AT_ONCE = 6;

/** Null if one of the teams doesn't exist. */
export async function frcShared(a: number, b: number): Promise<Loaded | null> {
  const [teamA, teamB, ofA, ofB, { today }] = await Promise.all([tbaTeam(a), tbaTeam(b), tbaAllTeamEvents(a), tbaAllTeamEvents(b), currentSeasons()]);
  if (!teamA || !teamB) return null;
  const theirs = new Set(ofB.map((e) => e.key));
  const shared = new Map(ofA.filter((e) => theirs.has(e.key) && e.start_date <= today).map((e) => [e.key, e]));

  // A team's matches come by season, so seasons without a shared event are never asked for.
  const years = [...new Set([...shared.values()].map((e) => e.year))];
  const matches = [];
  for (let i = 0; i < years.length; i += AT_ONCE) matches.push(...(await Promise.all(years.slice(i, i + AT_ONCE).map((y) => tbaTeamMatches(a, y)))).flat());

  const events = new Map<string, SharedEvent>();
  for (const [i, m] of sortMatches(matches).entries()) {
    const e = shared.get(m.event_key);
    if (!e) continue;
    const match = toMatch({ ...m, bonus: null }, i, e.year);
    if (![...match.red, ...match.blue].includes(b)) continue;
    const href = `/frc/event/${e.key}`;
    const at = events.get(e.key) ?? { name: e.name, season: e.year, seasonLabel: String(e.year), href, start: e.start_date, matches: [] };
    at.matches.push(matchRow(match, `${href}/matches/${match.slug}`));
    events.set(e.key, at);
  }
  return {
    names: { [a]: teamA.nickname, [b]: teamB.nickname },
    events: [...events.values()].sort(newestFirst),
    busy: [...shared.values()].some((e) => around({ start: e.start_date, end: e.end_date }, today)),
  };
}

type RawSeason = {
  eventCode: string;
  match: {
    id: number;
    description: string;
    actualStartTime: string | null;
    scheduledStartTime: string | null;
    teams: { teamNumber: number; alliance: string; surrogate: boolean }[];
  };
}[];
type RawEvents = { eventCode: string; event: { name: string; start: string; end: string } }[];

type RawScores = { teamByNumber: { matches: { eventCode: string; match: { id: number; scores: { red?: { totalPoints: number }; blue?: { totalPoints: number } } | null } }[] } | null };

/** A team's scores in one season, by event and match. */
async function ftcScores(team: number, season: number) {
  const data = await gql<RawScores>(
    `query($n: Int!, $s: Int!) {
      teamByNumber(number: $n) {
        matches(season: $s) { eventCode match { id scores { ... on MatchScores${season}${ftcSeasonTypeSuffix(season)} { red { totalPoints } blue { totalPoints } } } } }
      }
    }`,
    { n: team, s: season },
  );
  return new Map((data.teamByNumber?.matches ?? []).map((m) => [`${m.eventCode}-${m.match.id}`, m.match.scores]));
}

/**
 * One request finds the matches in every season. Scores then take one request per season the teams
 * shared: asked for several seasons at once, FTCScout only fills in the first one's scores.
 */
export async function ftcShared(a: number, b: number): Promise<Loaded | null> {
  const { ftc, today } = await currentSeasons();
  const seasons = Array.from({ length: ftc - FTC_FIRST_SEASON + 1 }, (_, i) => FTC_FIRST_SEASON + i);
  const parts = seasons.map(
    (s) => `e${s}: events(season: ${s}) { eventCode event { name start end } }
      m${s}: matches(season: ${s}) {
        eventCode
        match {
          id description actualStartTime scheduledStartTime
          teams { teamNumber alliance surrogate }
        }
      }`,
  );
  const data = await gql<{ a: ({ name: string } & Record<string, unknown>) | null; b: { name: string } | null }>(
    `query($a: Int!, $b: Int!) { a: teamByNumber(number: $a) { name ${parts.join(" ")} } b: teamByNumber(number: $b) { name } }`,
    { a, b },
  );
  if (!data.a || !data.b) return null;

  const { a: teamA, b: teamB } = data;
  const lists = seasons.map((season) => ({
    season,
    matches: ((teamA[`m${season}`] ?? []) as RawSeason).filter((x) => x.match.teams.some((t) => t.teamNumber === b)).sort((x, y) => x.match.id - y.match.id),
  }));
  const scores = new Map(await Promise.all(lists.filter((l) => l.matches.length).map(async (l) => [l.season, await ftcScores(a, l.season)] as const)));

  const events: SharedEvent[] = [];
  let busy = false;
  for (const { season, matches } of lists) {
    const known = new Map(((teamA[`e${season}`] ?? []) as RawEvents).map((e) => [e.eventCode, e.event]));
    busy ||= season === ftc && [...known.values()].some((e) => around(e, today));
    const found = new Map<string, SharedEvent>();
    for (const { eventCode, match: m } of matches) {
      const e = known.get(eventCode);
      const side = (alliance: string) => m.teams.filter((t) => t.alliance === alliance).map((t) => t.teamNumber);
      const [red, blue] = [side("Red"), side("Blue")];
      const href = `/ftc/event/${season}/${eventCode}`;
      const at = found.get(eventCode) ?? { name: e?.name ?? eventCode, season, seasonLabel: ftcSeasonLabel(season), href, start: e?.start ?? "", matches: [] };
      const score = scores.get(season)?.get(`${eventCode}-${m.id}`);
      const [redScore, blueScore] = [score?.red?.totalPoints ?? null, score?.blue?.totalPoints ?? null];
      const surrogates = m.teams.filter((t) => t.surrogate).map((t) => t.teamNumber);
      const time = m.actualStartTime ?? m.scheduledStartTime;
      at.matches.push({
        key: `${season}${eventCode}-${m.id}`, // match ids start over at each event
        label: m.description,
        href: `${href}/matches/${m.id}`,
        red,
        blue,
        redScore,
        blueScore,
        ...(surrogates.length && { surrogates }),
        ...(redScore === null && time && { time }),
      });
      found.set(eventCode, at);
    }
    events.push(...found.values());
  }
  return { names: { [a]: teamA.name, [b]: teamB.name }, events: events.sort(newestFirst), busy };
}
