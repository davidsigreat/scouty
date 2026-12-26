import "server-only";
import { currentSeasons, ftcSeasonLabel } from "@/lib/seasons";
import { ftcEpa } from "@/lib/ftc-epa/season";
import { frcCurrentStats } from "@/lib/teams/frc";
import { ftcSeasonSummary } from "@/lib/teams/ftc-record";
import { wltText } from "@/lib/teams/record";
import { rankPreview, type PreviewRow } from "./preview-rank";
import type { NEvent } from "./types";

export type Preview = {
  rows: PreviewRow[];
  /** "EPA" or "npOPR". */
  stat: string;
  /** Season the numbers are from. */
  season: string;
  /** The numbers are from the season before the event's. */
  lastSeason: boolean;
  /** Teams whose stats couldn't be loaded. */
  failed: number;
};

/** How an event's teams have done so far, strongest first. Throws if the source doesn't respond. */
export async function loadPreview(ev: NEvent): Promise<Preview> {
  if (ev.program === "frc") {
    const { year, teams } = await frcCurrentStats();
    const rows = ev.teams.map((t) => {
      // Extra robots ("4414B") have no stats of their own.
      const s = typeof t.number === "number" ? teams[t.number] : undefined;
      return {
        team: t.number,
        name: t.name,
        record: s ? wltText({ wins: s[4], losses: s[5], ties: s[6] }) : null,
        v: { total: s?.[0] ?? null, auto: s?.[1] ?? null, teleop: s?.[2] ?? null, endgame: s?.[3] ?? null },
      };
    });
    return { rows: rankPreview(rows), stat: "EPA", season: String(year), lastSeason: String(year) !== ev.seasonLabel, failed: 0 };
  }
  const { ftc: season } = await currentSeasons();
  const [epa, found] = await Promise.all([ftcEpa(), Promise.allSettled(ev.teams.map((t) => ftcSeasonSummary(Number(t.number), season)))]);
  const failed = found.filter((r) => r.status === "rejected").length;
  if (failed && failed === found.length) throw new Error("FTC season stats aren't ready yet");
  const rows = ev.teams.map((t, i) => {
    const r = found[i];
    const s = r.status === "fulfilled" ? r.value : null;
    const e = epa?.teams[Number(t.number)];
    return {
      team: t.number,
      name: t.name,
      record: s?.record ? wltText(s.record) : null,
      // Best OPRs stand in for everyone until EPA is ready: the two shouldn't be mixed.
      v: epa
        ? { total: e?.[0] ?? null, auto: e?.[1] ?? null, teleop: e?.[2] ?? null, endgame: null }
        : { total: s?.best?.npopr ?? null, auto: s?.best?.auto ?? null, teleop: s?.best?.teleop ?? null, endgame: null },
    };
  });
  return { rows: rankPreview(rows), stat: epa ? "EPA" : "npOPR", season: ftcSeasonLabel(season), lastSeason: false, failed };
}
