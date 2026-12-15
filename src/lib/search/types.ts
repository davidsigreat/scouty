import type { EventKind } from "@/lib/events/kind";

export type Hit = { program: "frc" | "ftc"; href: string; title: string; sub?: string; team?: number; kind?: EventKind };

export const SEARCH_LISTS = ["frc-teams", "ftc-teams", "frc-events", "ftc-events"] as const;
export type SearchList = (typeof SEARCH_LISTS)[number];

/** One page of a list. `next` is the cursor for the following page (null at the end). */
export type HitPage = { hits: Hit[]; next: string | null };
