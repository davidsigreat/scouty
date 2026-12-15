import type { LastMatch } from "./schedule";
import type { WLT } from "./record";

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

type EventBrief = { name: string; href: string; start: string; end: string };

export type TeamCard = TeamSummary & {
  live: EventBrief | null;
  next: EventBrief | null;
  last: { event: string; eventHref: string; match: LastMatch & { href: string }; finish: "winner" | "finalist" | null } | null;
};
