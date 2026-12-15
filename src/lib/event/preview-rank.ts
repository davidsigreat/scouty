import type { TeamId } from "@/lib/team-id";
import { compareTeams } from "../team-id.ts";

export type PreviewKey = "total" | "auto" | "teleop" | "endgame";
export type PreviewRow = {
  team: TeamId;
  name: string;
  /** Place among this event's teams; null without matches. */
  rank: number | null;
  record: string | null;
  v: Record<PreviewKey, number | null>;
};

/** Strongest first. Teams with the same total share a place, and teams without one go last, by number. */
export function rankPreview(rows: Omit<PreviewRow, "rank">[]): PreviewRow[] {
  const sorted = [...rows].sort((a, b) => {
    if (a.v.total === null || b.v.total === null) {
      return Number(a.v.total === null) - Number(b.v.total === null) || compareTeams(a.team, b.team);
    }
    return b.v.total - a.v.total || compareTeams(a.team, b.team);
  });
  let rank = 0;
  return sorted.map((r, i) => {
    if (r.v.total === null) return { ...r, rank: null };
    if (i === 0 || sorted[i - 1].v.total !== r.v.total) rank = i + 1;
    return { ...r, rank };
  });
}

/** The best teams in one part of the match. */
export function topIn(rows: PreviewRow[], key: PreviewKey, count = 5): PreviewRow[] {
  return rows
    .filter((r) => r.v[key] !== null)
    .sort((a, b) => b.v[key]! - a.v[key]!)
    .slice(0, count);
}
