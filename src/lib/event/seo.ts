import { dateRange } from "../format.ts";
import { combinesTeams, eventTabs } from "./tabs.ts";
import type { NEvent } from "./types";

/** An event's pages by their address, with "" for the main one: how each is named in titles, and what it has. */
const PAGES = {
  "": ["", "results, rankings, awards and teams"],
  preview: ["preview", "its teams and how they have done"],
  prediction: ["match prediction", "estimated win chances for each match"],
  results: ["qualification results", "qualification match scores"],
  playoffs: ["playoff results", "playoff match scores and alliances"],
  bracket: ["playoff bracket", "playoff bracket and alliances"],
  rankings: ["rankings", "team rankings, records and stats"],
  teams: ["teams", "every team and its stats"],
  alliances: ["alliance picks", "the teams still available for alliance selection"],
  awards: ["awards", "winners, finalists and every award"],
  advancement: ["advancement", "advancement points and the teams that moved on"],
  insights: ["insights", "charts and statistics"],
} as const;

export type EventPageName = keyof typeof PAGES;

type Ev = Pick<NEvent, "program" | "basePath" | "name" | "kind" | "start" | "end" | "location" | "live" | "preview" | "teams" | "matches" | "rankings" | "alliances" | "awards">;

/** "2026 Hawaii Regional": most events come back every year under the same name. */
export const nameWithYear = (ev: Pick<NEvent, "name" | "end">): string => (/\b20\d\d\b/.test(ev.name) ? ev.name : `${ev.end.slice(0, 4)} ${ev.name}`);

export function eventPageText(ev: Ev, page: EventPageName): { title: string; description: string } {
  const [label, about] = PAGES[page];
  const when = `${dateRange(ev.start, ev.end)}${ev.location ? ` · ${ev.location}` : ""}`;
  return {
    title: label ? `${nameWithYear(ev)} ${label}` : nameWithYear(ev),
    description: `${nameWithYear(ev)} (${ev.program.toUpperCase()}): ${about}. ${when}.`,
  };
}

/** The address search engines should list. Some of an event's addresses show the same thing as another one. */
export function mainEventPath(ev: Ev, page: EventPageName): string {
  let main: EventPageName = page;
  if (!eventTabs(ev as NEvent).length) main = "";
  else if (page === "preview" || (page === "results" && !ev.preview)) main = "";
  else if (page === "teams" && combinesTeams(ev)) main = "rankings";
  return main ? `${ev.basePath}/${main}` : ev.basePath;
}
