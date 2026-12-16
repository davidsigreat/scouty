import type { LastMatch } from "./schedule";
import type { WLT } from "./record";
import type { TeamId } from "@/lib/team-id";

/** Shared by the server and the My Teams cards. */
export type TeamSummary = {
  program: "frc" | "ftc";
  number: number;
  name: string;
  place: string;
  season: number;
  seasonLabel: string;
  record: WLT | null;
  stat: { label: string; value: number; rank: number | null; count: number | null } | null;
};

/** The next match a team plays at an event. */
export type NextMatch = {
  label: string;
  href: string;
  time: string | null;
  /** `time` is a live estimate, not the original schedule. */
  estimated: boolean;
  color: "red" | "blue";
  partners: TeamId[];
  opponents: TeamId[];
  /** The team's chance to win. Null without this season's stats for every team. */
  chance: number | null;
  /** Matches to play before it, or null if unknown. */
  ahead: number | null;
};

type EventBrief = { name: string; href: string; start: string; end: string };

export type TeamCard = TeamSummary & {
  live: EventBrief | null;
  next: EventBrief | null;
  nextMatch: NextMatch | null;
  last: { event: string; eventHref: string; match: LastMatch & { href: string }; finish: "winner" | "finalist" | null } | null;
};
