import type { NEvent } from "./types";

export type EventTab = "about" | "preview" | "results" | "rankings" | "awards" | "teams" | "insights";

/**
 * Tabs to show for an event. Competitions get all of them, even before there is data. Types that
 * never have matches (kickoffs, workshops...) get only the tabs that have something in them, and
 * none at all when there is nothing.
 */
export function eventTabs(ev: NEvent): EventTab[] {
  if (!ev.kind.noMatches || ev.matches.length) return [...(ev.preview ? (["preview"] as const) : []), "results", "rankings", "awards", "teams", "insights"];
  const tabs: EventTab[] = [];
  if (ev.rankings.length) tabs.push("rankings");
  if (ev.awards.length) tabs.push("awards");
  if (ev.teams.length) tabs.push("teams");
  return tabs.length ? ["about", ...tabs] : [];
}

/**
 * Whether an event gets a preview: teams are known and no scores are in. That includes events that
 * are over, because FTC scores often arrive days later. Past seasons don't get one (`current` is
 * false): the preview shows how teams are doing now.
 */
export function hasPreview(ev: Pick<NEvent, "kind" | "teams" | "matches">, current: boolean): boolean {
  return current && !ev.kind.noMatches && ev.teams.length > 0 && !ev.matches.some((m) => m.redScore !== null);
}
