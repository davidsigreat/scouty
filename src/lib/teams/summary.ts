import "server-only";
import { frcEventKind, ftcEventKind } from "@/lib/events/kind";
import { allianceAward } from "@/lib/event/awards";
import { ftcTeam } from "@/lib/ftcscout";
import { place } from "@/lib/format";
import { currentSeasons, FTC_FIRST_SEASON, ftcSeasonLabel } from "@/lib/seasons";
import { sbTeamYear } from "@/lib/statbotics";
import { tbaTeam, tbaTeamEvents } from "@/lib/tba";
import { ftcSeasonRecord } from "./ftc-record";
import { lastMatch, pickEvents, type TeamEvent } from "./schedule";
import { loadAnyEvent, nextMatch } from "./next-match";
import type { TeamCard, TeamSummary } from "./summary-types";

type Program = "frc" | "ftc";

async function oneSeason(program: Program, number: number, season: number): Promise<TeamSummary | null> {
  if (program === "frc") {
    const [team, epa] = await Promise.all([tbaTeam(number), sbTeamYear(number, season)]);
    if (!team) return null;
    const played = epa?.record && epa.record.wins + epa.record.losses + epa.record.ties > 0;
    return {
      program,
      number,
      name: team.nickname,
      place: place(team.city, team.state_prov, team.country),
      season,
      seasonLabel: String(season),
      record: played ? epa.record : null,
      // Before a team plays, its EPA is only a starting guess.
      stat: played && epa.total !== null ? { label: "EPA", value: epa.total, rank: epa.rank, count: epa.teamCount } : null,
    };
  }
  const [team, record] = await Promise.all([ftcTeam(number, season), ftcSeasonRecord(number, season).catch(() => null)]);
  if (!team) return null;
  const q = team.quickStats;
  return {
    program,
    number,
    name: team.name,
    place: place(team.location.city, team.location.state, team.location.country),
    season,
    seasonLabel: ftcSeasonLabel(season),
    record,
    stat: q ? { label: "Best npOPR", value: q.tot.value, rank: q.tot.rank, count: q.count } : null,
  };
}

/**
 * A team's name, record and main stat for a season. Without a season: the current one, or the one
 * before if the team hasn't played yet. Null if there's no such team.
 */
export async function teamSummary(program: Program, number: number, season?: number): Promise<TeamSummary | null> {
  if (season) return oneSeason(program, number, season);
  const current = (await currentSeasons())[program];
  const now = await oneSeason(program, number, current);
  if (!now || now.record || now.stat) return now;
  if (program === "ftc" && current <= FTC_FIRST_SEASON) return now;
  const before = await oneSeason(program, number, current - 1).catch(() => null);
  return before?.record || before?.stat ? before : now;
}

/** A team's events in a season, in the order the source lists them. */
export async function teamEvents(program: Program, number: number, season: number): Promise<TeamEvent[]> {
  if (program === "frc") {
    return (await tbaTeamEvents(number, season)).map((e) => ({
      id: e.key,
      name: e.name,
      href: `/frc/event/${e.key}`,
      start: e.start_date,
      end: e.end_date,
      where: place(e.city, e.state_prov, e.country),
      noMatches: frcEventKind(e.event_type).noMatches === true,
    }));
  }
  return ((await ftcTeam(number, season))?.events ?? []).map(({ eventCode, event, stats }) => ({
    id: eventCode,
    name: event.name,
    href: `/ftc/event/${season}/${eventCode}`,
    start: event.start,
    end: event.end,
    where: event.location ? place(event.location.city, event.location.state, event.location.country) : "",
    noMatches: ftcEventKind(event.type, event.name).noMatches === true,
    hasResults: stats !== null,
  }));
}

/** FRC event ids already start with the year. */
const loadEvent = (program: Program, e: { id: string; season: number }) => loadAnyEvent(program, e.season, program === "frc" ? e.id.slice(4) : e.id);

/** Everything a My Teams card shows. */
export async function teamCard(program: Program, number: number): Promise<TeamCard | null> {
  const summary = await teamSummary(program, number);
  if (!summary) return null;
  const seasons = await currentSeasons();
  const { today } = seasons;
  const current = seasons[program];

  // Next year's FRC events are announced in the fall, while the current season is still this year's.
  const years = [...new Set([summary.season, current, ...(program === "frc" ? [current + 1] : [])])];
  const lists = await Promise.all(years.map((y) => teamEvents(program, number, y).then((l) => l.map((e) => ({ ...e, season: y })))));
  const { live, next, past } = pickEvents(lists.flat(), today);

  // `today` is in UTC, so an event's last matches in the Americas can fall on the next day, and one
  // in Asia can start the day before. nextMatch() itself ignores matches that are long past.
  const nearby = (days: number) => new Date(Date.parse(today) + days * 86_400_000).toISOString().slice(0, 10);
  const around = [...live, ...past.filter((e) => e.end.slice(0, 10) >= nearby(-1)), ...(next && next.start.slice(0, 10) <= nearby(1) ? [next] : [])];
  let upcoming: TeamCard["nextMatch"] = null;
  for (const e of around) {
    const ev = await loadEvent(program, e).catch(() => null);
    upcoming = ev && (await nextMatch(ev, number));
    if (upcoming) break;
  }

  // The newest event may not have results yet, so look at one more.
  let last: TeamCard["last"] = null;
  for (const e of [...live, ...past.filter((p) => p.hasResults !== false)].slice(0, 2)) {
    const ev = await loadEvent(program, e).catch(() => null);
    const match = ev && lastMatch(ev.matches, number);
    if (!ev || !match) continue;
    const won = ev.awards.filter((a) => a.recipients.some((r) => r.team === number)).map((a) => allianceAward(a.name));
    last = {
      event: ev.name,
      eventHref: ev.basePath,
      match: { ...match, href: `${ev.basePath}/matches/${match.slug}` },
      finish: won.includes("winner") ? "winner" : won.includes("finalist") ? "finalist" : null,
    };
    break;
  }
  const brief = (e: TeamEvent | undefined) => (e ? { name: e.name, href: e.href, start: e.start, end: e.end } : null);
  return { ...summary, live: brief(live[0]), next: brief(next), nextMatch: upcoming, last };
}
