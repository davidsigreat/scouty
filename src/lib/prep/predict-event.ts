import "server-only";
import { loadPreview } from "@/lib/event/preview";
import type { NEvent } from "@/lib/event/types";
import { sbScoreSpread } from "@/lib/statbotics";
import { frcCurrentStats } from "@/lib/teams/frc";
import { ftcSeasonSummary } from "@/lib/teams/ftc-record";
import { currentSeasons, ftcSeasonLabel } from "@/lib/seasons";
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

/**
 * Red's chance to win one match, looking up only its own teams. Null if a team has no stats this
 * season, or the source doesn't respond.
 */
export async function matchChance(ev: NEvent, m: Pick<NEvent["matches"][number], "red" | "blue">): Promise<number | null> {
  const size = ALLIANCE_SIZE[ev.program];
  if (m.red.length !== size || m.blue.length !== size) return null;
  const sum = (list: (number | null | undefined)[]) => (list.every((v) => typeof v === "number") ? list.reduce<number>((a, b) => a + b!, 0) : null);
  try {
    if (ev.program === "frc") {
      const { year, teams } = await frcCurrentStats();
      if (String(year) !== ev.seasonLabel) return null;
      const total = (list: typeof m.red) => sum(list.map((t) => (typeof t === "number" ? teams[t]?.[0] : null)));
      return winChance("frc", total(m.red), total(m.blue), await sbScoreSpread(year));
    }
    const { ftc: season } = await currentSeasons();
    if (ftcSeasonLabel(season) !== ev.seasonLabel) return null;
    const total = async (list: typeof m.red) => sum((await Promise.all(list.map((t) => ftcSeasonSummary(Number(t), season)))).map((s) => s?.best?.npopr));
    const [red, blue] = await Promise.all([total(m.red), total(m.blue)]);
    return winChance("ftc", red, blue, null);
  } catch {
    return null;
  }
}
