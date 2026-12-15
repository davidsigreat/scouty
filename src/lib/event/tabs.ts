import type { NEvent } from "./types";

export type EventTab = "about" | "results" | "rankings" | "awards" | "teams" | "insights";

/**
 * Tabs to show for an event. Competitions get all of them, even before there is data. Types that
 * never have matches (kickoffs, workshops...) get only the tabs that have something in them, and
 * none at all when there is nothing.
 */
export function eventTabs(ev: NEvent): EventTab[] {
  if (!ev.kind.noMatches || ev.matches.length) return ["results", "rankings", "awards", "teams", "insights"];
  const tabs: EventTab[] = [];
  if (ev.rankings.length) tabs.push("rankings");
  if (ev.awards.length) tabs.push("awards");
  if (ev.teams.length) tabs.push("teams");
  return tabs.length ? ["about", ...tabs] : [];
}
