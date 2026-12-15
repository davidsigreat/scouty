import type { NEvent } from "./types";

export type EventTab = "about" | "preview" | "prediction" | "picks" | "results" | "rankings" | "awards" | "teams" | "insights";

/**
 * Tabs to show for an event. Competitions get all of them, even before there is data. Types that
 * never have matches (kickoffs, workshops...) get only the tabs that have something in them, and
 * none at all when there is nothing.
 */
export function eventTabs(ev: NEvent): EventTab[] {
  if (!ev.kind.noMatches || ev.matches.length) {
    const prediction: EventTab[] = hasPrediction(ev) ? ["prediction"] : [];
    const first: EventTab[] = ev.preview ? ["preview", ...prediction, "results"] : ["results", ...prediction];
    return [...first, "rankings", ...(hasPicks(ev) ? (["picks"] as const) : []), "awards", "teams", "insights"];
  }
  const tabs: EventTab[] = [];
  if (ev.rankings.length) tabs.push("rankings");
  if (ev.awards.length) tabs.push("awards");
  if (ev.teams.length) tabs.push("teams");
  return tabs.length ? ["about", ...tabs] : [];
}

/** Whether matches can still be predicted: no scores are in yet, or the event is on and its final isn't decided. */
export function hasPrediction(ev: Pick<NEvent, "kind" | "preview" | "live" | "teams" | "matches">): boolean {
  if (ev.kind.noMatches || !ev.teams.length) return false;
  if (ev.preview) return true;
  const finals = ev.matches.filter((m) => m.finalsLevel && m.redScore !== null && m.blueScore !== null);
  const decided = (["red", "blue"] as const).some((c) => {
    const wins = finals.filter((m) => (c === "red" ? m.redScore! > m.blueScore! : m.blueScore! > m.redScore!));
    return wins.length > 0 && wins.length >= wins[0].winsNeeded;
  });
  return ev.live && !decided;
}

/** Types without an alliance selection: league meets, scrimmages, and finals between division winners. */
const NO_SELECTION = new Set(["LM", "SC", "CF"]);

/** Whether the alliance selection is still ahead, with something to base picks on. */
export function hasPicks(ev: Pick<NEvent, "kind" | "preview" | "rankings" | "alliances" | "matches">): boolean {
  return (
    !ev.kind.noMatches &&
    !NO_SELECTION.has(ev.kind.code) &&
    (ev.preview || ev.rankings.length > 0) &&
    ev.alliances.length === 0 &&
    !ev.matches.some((m) => m.level === "playoff" && m.redScore !== null)
  );
}

/**
 * Whether an event gets a preview: teams are known and no scores are in. That includes events that
 * are over, because FTC scores often arrive days later. Past seasons don't get one (`current` is
 * false): the preview shows how teams are doing now.
 */
export function hasPreview(ev: Pick<NEvent, "kind" | "teams" | "matches">, current: boolean): boolean {
  return current && !ev.kind.noMatches && ev.teams.length > 0 && !ev.matches.some((m) => m.redScore !== null);
}
