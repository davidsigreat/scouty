/** An alliance's score split up (no server-only, so it can be tested). */

/** The parts add up to the score. */
export type ScoreParts = {
  auto: number;
  /** Without the endgame, unless `endgame` is null. */
  teleop: number;
  /** Null when the source doesn't separate it; it's then part of `teleop`. */
  endgame: number | null;
  /** Points from the other alliance's fouls. Negative in FRC 2015, when fouls cost your own points. */
  fouls: number;
  /** Whatever the source counts outside those, such as 2023's links and referee adjustments. */
  other: number;
};

type Breakdown = Record<string, unknown>;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** The fields that make up the endgame each season. They're all included in TBA's teleop points. */
const ENDGAME: Record<number, string[]> = {
  2016: ["teleopChallengePoints", "teleopScalePoints"],
  2017: ["teleopTakeoffPoints"],
  2018: ["endgamePoints"],
  2019: ["habClimbPoints"],
  2020: ["endgamePoints"],
  2021: ["endgamePoints"],
  2022: ["endgamePoints"],
  2023: ["endGameChargeStationPoints", "endGameParkPoints"],
  2024: ["endGameTotalStagePoints"],
  2025: ["endGameBargePoints"],
  2026: ["hubScore.endgamePoints", "endGameTowerPoints"],
};

const read = (b: Breakdown, path: string) => num(path.split(".").reduce<unknown>((o, k) => (o as Breakdown | undefined)?.[k], b));

/** From TBA's score_breakdown, whose field names change every season. Null if it has no split. */
export function frcParts(year: number, b: Breakdown | null | undefined, score: number): ScoreParts | null {
  if (!b || score < 0) return null;
  const auto = num(b.autoPoints) ?? num(b.totalAutoPoints) ?? num(b.auto_points);
  const all = num(b.teleopPoints) ?? num(b.totalTeleopPoints) ?? num(b.teleop_points);
  if (auto === null || all === null) return null;
  const found = (ENDGAME[year] ?? ["endgamePoints"]).map((f) => read(b, f));
  const endgame = found.some((v) => v === null) ? null : found.reduce<number>((n, v) => n + v!, 0);
  const foul = num(b.foulPoints) ?? num(b.foul_points) ?? 0;
  const fouls = year === 2015 && foul ? -foul : foul;
  return { auto, teleop: all - (endgame ?? 0), endgame, fouls, other: score - auto - all - fouls };
}

/** From FTCScout's totals. Until 2023-24 its teleop leaves out the endgame; since then there's no endgame number. */
export function ftcParts(season: number, s: { totalPoints: number; totalPointsNp: number; autoPoints: number; dcPoints: number }): ScoreParts {
  const rest = s.totalPointsNp - s.autoPoints - s.dcPoints;
  const split = season <= 2023;
  return { auto: s.autoPoints, teleop: s.dcPoints, endgame: split ? rest : null, fouls: s.totalPoints - s.totalPointsNp, other: split ? 0 : rest };
}
