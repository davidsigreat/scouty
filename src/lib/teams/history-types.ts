/** A team's rating through a season: per match for FRC (EPA), per event for FTC (OPR). */
export type TeamHistory = {
  team: number;
  name: string;
  points: { label: string; event: string; v: Record<string, number | null> }[];
};

export const HISTORY_STATS = {
  frc: [
    { key: "epa", label: "Total EPA" },
    { key: "auto", label: "Auto EPA" },
    { key: "teleop", label: "Teleop EPA" },
    { key: "endgame", label: "Endgame EPA" },
  ],
  ftc: [
    { key: "npopr", label: "npOPR" },
    { key: "auto", label: "Auto OPR" },
    { key: "teleop", label: "TeleOp OPR" },
  ],
} as const;

/** One color per line, so no more teams than colors. */
export const MAX_COMPARED = 5;

/** "4414,254" -> [4414, 254], without repeats or junk. */
export function parseTeams(text: string | null | undefined): number[] {
  const list = (text ?? "").split(",").map(Number);
  return [...new Set(list.filter((n) => Number.isInteger(n) && n > 0 && n < 1_000_000))].slice(0, MAX_COMPARED);
}
