import { fmt } from "../format.ts";
import { wltText } from "./record.ts";
import type { TeamSummary } from "./summary-types";

/** A team page's description for search results: its place, then its record and main stat this season. */
export function teamDescription(place: string, t: Pick<TeamSummary, "seasonLabel" | "record" | "stat"> | null): string {
  const played = t?.record && t.record.wins + t.record.losses + t.record.ties > 0 ? `${wltText(t.record)} record` : null;
  const s = t?.stat;
  // FTC's is the best of the season's events, without penalty points.
  const stat = s && `${s.label === "EPA" ? "EPA" : "best OPR"} ${fmt(s.value)}${s.rank && s.count ? ` (#${s.rank} of ${s.count})` : ""}`;
  const season = [played, stat].filter(Boolean).join(", ");
  const where = place ? `${place}. ` : "";
  return season ? `${where}${t!.seasonLabel} season: ${season}. Every match, event and award.` : `${where}Record, stats, matches and awards.`;
}
