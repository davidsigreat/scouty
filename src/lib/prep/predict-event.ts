import "server-only";
import { loadPreview } from "@/lib/event/preview";
import type { NEvent } from "@/lib/event/types";
import { prepSeason } from "./load";
import { ALLIANCE_SIZE, allianceSum, winChance } from "./predict";

/** Red's chance to win each of an event's matches that has no score yet, from its teams' seasons so far. */
export async function predictEvent(ev: NEvent) {
  const [{ rows, season, lastSeason }, { spread }] = await Promise.all([loadPreview(ev), prepSeason(ev.program)]);
  const size = ALLIANCE_SIZE[ev.program];
  const stats = new Map(rows.map((r) => [r.team, r]));
  const total = (teams: NEvent["matches"][number]["red"]) => {
    const found = teams.flatMap((t) => stats.get(t) ?? []);
    return found.length === size ? allianceSum(found, "total") : null;
  };
  const left = ev.matches
    .filter((m) => m.redScore === null && m.blueScore === null && m.red.length === size && m.blue.length === size)
    .map((m) => {
      const [red, blue] = [total(m.red), total(m.blue)];
      return { ...m, expected: { red, blue }, chance: winChance(ev.program, red, blue, spread) };
    });
  return { left, season, lastSeason, spread };
}
