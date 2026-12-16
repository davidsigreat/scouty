/**
 * The shapes /api/v1 returns. Other apps depend on them, so they're written out here instead of
 * passing the site's own types through: adding a field is fine, renaming or removing one needs a v2.
 */
import type { NAlliance, NAward, NEvent, NMatch, NTeam } from "../event/types.ts";
import type { ScoreParts } from "../event/score-parts.ts";
import type { IndexedEvent, Program } from "../events/filters.ts";
import type { EventKind } from "../events/kind.ts";
import type { Hit } from "../search/types.ts";
import type { TeamHistory } from "../teams/history-types.ts";
import type { TeamSummary } from "../teams/summary-types.ts";
import type { ListRow } from "../teams/types.ts";

/** Event ids are the season then the code, for both programs: "2026hiho", "2025USHICMP". */
export function parseEventId(program: Program, id: string): { season: number; code: string; id: string } | null {
  const m = /^(\d{4})([a-z0-9]{1,30})$/i.exec(id);
  if (!m) return null;
  const code = program === "frc" ? m[2].toLowerCase() : m[2].toUpperCase();
  return { season: Number(m[1]), code, id: m[1] + code };
}

/** "/frc/event/2026hiho" -> "2026hiho", "/ftc/event/2025/USHICMP" -> "2025USHICMP" */
export const eventIdFromHref = (href: string) => href.replace(/^\/(frc|ftc)\/event\//, "").replace("/", "");

const day = (d: string) => d.slice(0, 10);
const kindOut = ({ code, label }: EventKind) => ({ code, label });

export function eventStatus(start: string, end: string, today: string): "upcoming" | "live" | "past" {
  return day(start) > today ? "upcoming" : day(end) < today ? "past" : "live";
}

export function eventRowOut(e: IndexedEvent, today: string) {
  return {
    id: eventIdFromHref(e.href),
    program: e.program,
    name: e.name,
    type: kindOut(e.kind),
    start: day(e.start),
    end: day(e.end),
    status: eventStatus(e.start, e.end, today),
    location: e.where,
    regions: e.regions.map((r) => r.value),
    remote: e.remote,
  };
}

/** Score splits and videos that come separately from the match (FRC). */
export type MatchExtra = { red: ScoreParts | null; blue: ScoreParts | null; videos: { youtubeId: string | null; url: string }[] };

export function matchOut(m: NMatch, eventId: string, bonusLabels: string[], extra?: MatchExtra) {
  const side = (color: "red" | "blue") => {
    const bonus = color === "red" ? m.redBonus : m.blueBonus;
    const parts = extra ? extra[color] : color === "red" ? m.redParts : m.blueParts;
    return {
      teams: m[color],
      score: color === "red" ? m.redScore : m.blueScore,
      /** Adds up to the score; see ScoreParts. */
      points: parts ? { auto: parts.auto, teleop: parts.teleop, endgame: parts.endgame, fouls: parts.fouls, other: parts.other } : null,
      bonusRankingPoints: bonus ? Object.fromEntries(bonusLabels.map((label, i) => [label, bonus[i] ?? false])) : null,
    };
  };
  return {
    id: m.slug,
    event: eventId,
    label: m.label,
    level: m.level,
    series: m.series,
    order: m.order,
    time: m.time,
    timeType: m.time ? m.timeKind : null,
    red: side("red"),
    blue: side("blue"),
    surrogates: m.surrogates,
    videos: extra?.videos ?? [],
  };
}

const teamOut = (t: NTeam) => ({ number: t.number, name: t.name, location: t.location, rookieYear: t.rookieYear });
const allianceOut = (a: NAlliance) => ({ seed: a.seed, name: a.name, teams: a.teams, backup: a.backup });
const awardOut = (a: NAward) => ({ name: a.name, recipients: a.recipients.map((r) => ({ team: r.team, person: r.person })) });

export const EVENT_PARTS = ["teams", "matches", "rankings", "alliances", "awards"] as const;
export type EventPart = (typeof EVENT_PARTS)[number];

/** `extras` is only needed for the matches. */
export function eventPartOut(ev: NEvent, id: string, part: EventPart, extras: Record<string, MatchExtra> = {}): unknown[] {
  switch (part) {
    case "teams":
      return ev.teams.map(teamOut);
    case "matches":
      return ev.matches.map((m) => matchOut(m, id, ev.bonusLabels, extras[m.slug]));
    case "rankings":
      return ev.rankings.map((r) => ({ rank: r.rank, team: r.team, record: r.record, stats: r.values }));
    case "alliances":
      return ev.alliances.map(allianceOut);
    case "awards":
      return ev.awards.map(awardOut);
  }
}

export function eventOut(ev: NEvent, id: string, today: string, extras: Record<string, MatchExtra>) {
  return {
    id,
    program: ev.program,
    season: Number(id.slice(0, 4)),
    name: ev.name,
    type: kindOut(ev.kind),
    week: ev.week || null,
    start: day(ev.start),
    end: day(ev.end),
    status: eventStatus(ev.start, ev.end, today),
    location: ev.location,
    streams: ev.streams.map((s) => s.url),
    /** What each key in a ranking's `stats` means. */
    rankingStats: ev.rankCols.map(({ key, label }) => ({ key, label })),
    teams: eventPartOut(ev, id, "teams"),
    rankings: eventPartOut(ev, id, "rankings"),
    matches: eventPartOut(ev, id, "matches", extras),
    alliances: eventPartOut(ev, id, "alliances"),
    awards: eventPartOut(ev, id, "awards"),
    notes: ev.notes,
  };
}

/** `logo` is an address that may have nothing at it: plenty of teams have no logo. */
export function teamSummaryOut(t: TeamSummary, origin: string) {
  return {
    program: t.program,
    number: t.number,
    name: t.name,
    location: t.place,
    logo: `${origin}/api/v1/${t.program}/teams/${t.number}/logo`,
    season: t.season,
    record: t.record,
    rating: t.stat ? { name: t.stat.label, value: t.stat.value, rank: t.stat.rank, outOf: t.stat.count } : null,
  };
}

export function teamRowOut(r: ListRow) {
  return {
    number: r.n,
    name: r.name,
    location: r.place,
    district: r.tag || null,
    /** FTC rows are a team's result at one event; null for FRC, whose rows cover the season. */
    event: r.sub ? { id: eventIdFromHref(r.sub.href), name: r.sub.label } : null,
    record: r.record,
    stats: r.v,
  };
}

export const historyOut = (h: TeamHistory) => h.points.map((p) => ({ label: p.label, event: p.event || p.label, stats: p.v }));

export function hitOut(h: Hit) {
  if (h.team) return { kind: "team", program: h.program, number: h.team, name: h.title.replace(/^\d+ · /, ""), location: h.sub || null };
  return { kind: "event", program: h.program, id: eventIdFromHref(h.href), name: h.title, type: h.kind ? kindOut(h.kind) : null };
}
