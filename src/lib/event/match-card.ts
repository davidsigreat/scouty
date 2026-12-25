import type { NEvent, NMatch } from "./types";
import { nameWithYear } from "./seo.ts";

/** A match's name in full: "Qualification 18", "Playoff match 7", "Final 1", "Semifinal 2, game 1". */
export function matchTitle(m: Pick<NMatch, "label" | "level" | "seriesLabel" | "finalsLevel" | "winsNeeded">): string {
  const n = /(\d+)\D*$/.exec(m.label)?.[1] ?? "";
  if (m.level === "qual") return `Qualification ${n}`.trim();
  if (m.finalsLevel) return `Final ${n}`.trim();
  if (m.winsNeeded === 2) return `${m.seriesLabel}, game ${n}`;
  return `${(m.seriesLabel ?? m.label).replace(/^Match /, "Playoff match ")}${/replay/.test(m.label) ? " (replay)" : ""}`;
}

export const isScored = (m: Pick<NMatch, "redScore" | "blueScore">): boolean => m.redScore !== null && m.blueScore !== null;

/** The address of a match's picture. The score is in it, so apps that saved a picture from before the match, or before a correction, get the new one. */
export function matchImage(ev: Pick<NEvent, "basePath">, m: Pick<NMatch, "slug" | "redScore" | "blueScore">): string {
  return `${ev.basePath.replace(/^\/(frc|ftc)\/event\//, "/og/match/$1/")}/${m.slug}${isScored(m) ? `?score=${m.redScore}-${m.blueScore}` : ""}`;
}

/** What a shared link says next to the picture. */
export function matchText(ev: Pick<NEvent, "name" | "end">, m: Pick<NMatch, "label" | "level" | "seriesLabel" | "finalsLevel" | "winsNeeded" | "red" | "blue" | "redScore" | "blueScore">): { title: string; description: string } {
  const side = (name: string, teams: NMatch["red"], score: number | null) => `${name} ${teams.join(", ")}${isScored(m) ? `: ${score}` : ""}`;
  return {
    title: `${matchTitle(m)} · ${nameWithYear(ev)}`,
    description: `${side("Red", m.red, m.redScore)}. ${side("Blue", m.blue, m.blueScore)}.`,
  };
}
