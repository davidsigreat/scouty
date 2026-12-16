import type { TeamId } from "../team-id.ts";
import type { NEvent } from "./types.ts";

/**
 * Teams that may still have a match at an event, so pages only look up a next match for those.
 * Empty when it's over: FTC events can go days without scores, or never get some of them.
 */
export function teamsToPlay(ev: Pick<NEvent, "live" | "preview" | "matches">): TeamId[] {
  if (!ev.live && !ev.preview) return [];
  return [...new Set(ev.matches.filter((m) => m.redScore === null && m.blueScore === null).flatMap((m) => [...m.red, ...m.blue]))];
}
