import type { NMatch } from "@/lib/event/types";
import type { TeamId } from "@/lib/team-id";

export type TeamEvent = { id: string; name: string; href: string; start: string; end: string; where: string; noMatches: boolean; /** False when the source has no results for the team there. */ hasResults?: boolean };

/** Splits a team's events into happening today, the next one, and finished ones (newest first). */
export function pickEvents<E extends TeamEvent>(events: E[], today: string): { live: E[]; next: E | undefined; past: E[] } {
  const day = (d: string) => d.slice(0, 10);
  const list = events.filter((e) => !e.noMatches);
  return {
    live: list.filter((e) => day(e.start) <= today && today <= day(e.end)).sort((a, b) => b.start.localeCompare(a.start)),
    next: list.filter((e) => day(e.start) > today).sort((a, b) => a.start.localeCompare(b.start))[0],
    past: list.filter((e) => day(e.end) < today).sort((a, b) => b.end.localeCompare(a.end) || b.start.localeCompare(a.start)),
  };
}

export type LastMatch = { slug: string; label: string; us: number; them: number; result: "W" | "L" | "T" };

/** The last match a team has played at an event, with its own score first. */
export function lastMatch(matches: Pick<NMatch, "slug" | "label" | "order" | "red" | "blue" | "redScore" | "blueScore">[], team: TeamId): LastMatch | null {
  const m = matches
    .filter((x) => x.redScore !== null && x.blueScore !== null && (x.red.includes(team) || x.blue.includes(team)))
    .reduce<(typeof matches)[number] | null>((a, b) => (!a || b.order > a.order ? b : a), null);
  if (!m) return null;
  const [us, them] = m.red.includes(team) ? [m.redScore!, m.blueScore!] : [m.blueScore!, m.redScore!];
  return { slug: m.slug, label: m.label, us, them, result: us > them ? "W" : us < them ? "L" : "T" };
}

/** A match this long past its time with no score was most likely played: FTC scores can arrive hours or days late. */
const STALE_MS = 2 * 60 * 60 * 1000;
/** A match is skipped once scores are in for matches this far after it. */
const PASSED = 3;

type Upcoming = Pick<NMatch, "order" | "time" | "red" | "blue" | "redScore" | "blueScore">;

/**
 * The next match a team plays at an event, and how many come before it (null when no scores are in,
 * since we can't tell how far along the event is). Null if none is scheduled.
 */
export function upcomingMatch<M extends Upcoming>(matches: M[], team: TeamId, now: number): { match: M; ahead: number | null } | null {
  const last = matches.reduce((n, m) => (m.redScore !== null && m.blueScore !== null ? Math.max(n, m.order) : n), -1);
  const open = matches
    .filter((m) => m.redScore === null && m.blueScore === null && m.order > last - PASSED && !(m.time && Date.parse(m.time) < now - STALE_MS))
    .sort((a, b) => a.order - b.order);
  const match = open.find((m) => m.red.includes(team) || m.blue.includes(team));
  if (!match) return null;
  return { match, ahead: last < 0 ? null : open.filter((m) => m.order > last && m.order < match.order).length };
}
