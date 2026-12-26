import "server-only";
import { matchRow } from "@/lib/event/match-row";
import { toMatch } from "@/lib/event/frc";
import { loadFtcEvent } from "@/lib/event/ftc";
import type { FtcEventSummary } from "@/lib/ftc-convert";
import { ftcTeam, ftcTeamEventList } from "@/lib/ftc-first";
import { currentSeasons, FTC_FIRST_SEASON, ftcSeasonLabel } from "@/lib/seasons";
import { frcTeam } from "@/lib/frc-first";
import { sortMatches, tbaAllTeamEvents, tbaTeamMatches } from "@/lib/tba";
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
  const [teamA, teamB, ofA, ofB, { today }] = await Promise.all([frcTeam(a), frcTeam(b), tbaAllTeamEvents(a), tbaAllTeamEvents(b), currentSeasons()]);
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

/** Seasons looked through at a time. */
const SEASONS_AT_ONCE = 4;

/** Events in every season that both teams were at, then the matches they shared there. */
export async function ftcShared(a: number, b: number): Promise<Loaded | null> {
  const { ftc, today } = await currentSeasons();
  const [teamA, teamB] = await Promise.all([ftcTeam(a, ftc), ftcTeam(b, ftc)]);
  if (!teamA || !teamB) return null;
  const seasons = Array.from({ length: ftc - FTC_FIRST_SEASON + 1 }, (_, i) => ftc - i);
  const shared: FtcEventSummary[] = [];
  for (let i = 0; i < seasons.length; i += SEASONS_AT_ONCE) {
    const found = await Promise.all(
      seasons.slice(i, i + SEASONS_AT_ONCE).map(async (season) => {
        const ofA = season === ftc ? teamA.events : await ftcTeamEventList(a, season);
        if (!ofA.length) return [];
        const theirs = new Set((season === ftc ? teamB.events : await ftcTeamEventList(b, season)).map((e) => e.code));
        return ofA.filter((e) => theirs.has(e.code) && !e.remote && e.start <= today);
      }),
    );
    shared.push(...found.flat());
  }

  const events: SharedEvent[] = [];
  for (let i = 0; i < shared.length; i += AT_ONCE) {
    const loaded = await Promise.all(shared.slice(i, i + AT_ONCE).map(async (e) => ({ e, ev: await loadFtcEvent(e.season, e.code) })));
    for (const { e, ev } of loaded) {
      const matches = (ev?.matches ?? []).filter((m) => [a, b].every((t) => m.red.includes(t) || m.blue.includes(t)));
      if (!ev || !matches.length) continue;
      const rows = matches.map((m) => ({ ...matchRow(m, `${ev.basePath}/matches/${m.slug}`), key: `${e.season}${e.code}-${m.slug}` })); // match ids start over at each event
      events.push({ name: ev.name, season: e.season, seasonLabel: ftcSeasonLabel(e.season), href: ev.basePath, start: e.start, matches: rows });
    }
  }
  return { names: { [a]: teamA.name, [b]: teamB.name }, events: events.sort(newestFirst), busy: shared.some((e) => around(e, today)) };
}
