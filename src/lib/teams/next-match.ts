import "server-only";
import { loadFrcEvent } from "@/lib/event/frc";
import { loadFtcEvent } from "@/lib/event/ftc";
import type { NEvent } from "@/lib/event/types";
import { matchChance } from "@/lib/prep/predict-event";
import { upcomingMatch } from "./schedule";
import type { NextMatch } from "./summary-types";

/** The next match a team plays at an event, with its chance to win. Null if none is scheduled. */
export async function nextMatch(ev: NEvent, team: number): Promise<NextMatch | null> {
  const found = upcomingMatch(ev.matches, team, Date.now());
  if (!found) return null;
  const { match: m, ahead } = found;
  const red = m.red.includes(team);
  const chance = await matchChance(ev, m);
  return {
    label: m.label,
    href: `${ev.basePath}/matches/${m.slug}`,
    time: m.time,
    estimated: m.timeKind === "predicted",
    color: red ? "red" : "blue",
    partners: (red ? m.red : m.blue).filter((t) => t !== team),
    opponents: red ? m.blue : m.red,
    chance: chance === null ? null : red ? chance : 1 - chance,
    ahead,
  };
}

export const loadAnyEvent = (program: "frc" | "ftc", season: number, code: string) =>
  program === "frc" ? loadFrcEvent(`${season}${code}`) : loadFtcEvent(season, code);
