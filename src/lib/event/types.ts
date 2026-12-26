import type { TeamId } from "@/lib/team-id";
import type { EventKind } from "@/lib/events/kind";
import type { ScoreParts } from "./score-parts";

/**
 * A program-neutral view of an event. FRC (FIRST and TBA) and FTC (FIRST) loaders both produce this,
 * so every event tab (results, bracket, rankings, awards, teams, insights) is written once.
 */
export type Program = "frc" | "ftc";

export type NTeam = {
  number: TeamId;
  name: string;
  location: string;
  rookieYear: number | null;
};

export type NMatch = {
  key: string;
  /** URL segment of the match page: TBA match suffix ("qm12") or our FTC match id (see matchId). */
  slug: string;
  label: string;
  level: "qual" | "playoff";
  /** Playoff series this game belongs to (e.g. "sf7", "f1", "de3"); null for quals. */
  series: string | null;
  seriesLabel: string | null;
  /** When it started, or is expected to (ISO, UTC). Null if unknown. */
  time: string | null;
  /** Where `time` comes from: it was played, a live estimate (FRC), or the original schedule. */
  timeKind: "actual" | "predicted" | "scheduled";
  /** Sort order of the match within the event. */
  order: number;
  /** Games needed to win the series: 1 (FRC 2023+ / FTC double elim) or 2 (best of 3). */
  winsNeeded: 1 | 2;
  /** True for the finals series (FRC "f", FTC "Finals"). */
  finalsLevel: boolean;
  red: TeamId[];
  blue: TeamId[];
  /** Teams playing an extra match that doesn't count toward their ranking. */
  surrogates: TeamId[];
  redScore: number | null;
  blueScore: number | null;
  /** Bonus ranking points earned, in the order of NEvent.bonusLabels (quals only). */
  redBonus?: boolean[] | null;
  blueBonus?: boolean[] | null;
  /** Optional per-alliance breakdown (only FTC sets it here). */
  redParts?: ScoreParts | null;
  blueParts?: ScoreParts | null;
};

export type NAlliance = {
  seed: number;
  name: string;
  /** Captain first, then picks in order. */
  teams: TeamId[];
  backup: TeamId | null;
};

export type NRankCol = { key: string; label: string; digits: number; leader?: boolean; /** Shown with its sign, "+3.2". */ signed?: boolean };

export type NRankRow = {
  rank: number;
  team: TeamId;
  record: string | null;
  values: Record<string, number | null>;
};

/** `person` is only set for awards that go to adults (mentors, volunteers); student names are dropped. `students`: how many of the team's students won it. */
export type NAward = { name: string; recipients: { team: TeamId | null; person: string | null; students?: number }[] };

export type NLink = { label: string; url: string };

/** Data for the event's chart: one dot per team, any two stats as axes. */
export type NChart = {
  axes: { key: string; label: string }[];
  /** Starting axes. Together they add up to `total`, unless `separate` is set. */
  x: string;
  y: string;
  total: string;
  separate?: boolean;
  points: { team: TeamId; name: string; v: Record<string, number | null> }[];
  note: string;
};

export type NEvent = {
  program: Program;
  /** URL base for the event's tabs, e.g. "/frc/event/2026casnv". */
  basePath: string;
  name: string;
  kind: EventKind;
  /** Extra text after the type, e.g. "Week 2"; "" if none. */
  week: string;
  seasonLabel: string;
  seasonHref: string;
  start: string;
  end: string;
  location: string;
  live: boolean;
  /** Its last day has passed. */
  over: boolean;
  /** The team list is out and no scores are in yet, so a preview makes sense. Can be true after the event. */
  preview: boolean;
  streams: NLink[];
  external: NLink[];
  teams: NTeam[];
  matches: NMatch[];
  rankCols: NRankCol[];
  rankings: NRankRow[];
  /** Null until enough teams have numbers. */
  chart: NChart | null;
  alliances: NAlliance[];
  awards: NAward[];
  /** Names of the season's bonus ranking points ("Auto Bonus", "Coral Bonus", ...); empty if none. */
  bonusLabels: string[];
  /** Notes about missing sources, shown on the relevant tab (e.g. Statbotics down). */
  notes: string[];
};
