import assert from "node:assert/strict";
import { test } from "node:test";
import { frcParts, ftcParts, type ScoreParts } from "./score-parts.ts";

const sum = (p: ScoreParts | null) => p!.auto + p!.teleop + (p!.endgame ?? 0) + p!.fouls + p!.other;

test("FRC parts add up to the score, with the endgame taken out of teleop", () => {
  const y2026 = frcParts(2026, { totalAutoPoints: 33, totalTeleopPoints: 195, endGameTowerPoints: 0, foulPoints: 0, hubScore: { endgamePoints: 56 } }, 228);
  assert.deepEqual(y2026, { auto: 33, teleop: 139, endgame: 56, fouls: 0, other: 0 });
  const y2025 = frcParts(2025, { autoPoints: 9, teleopPoints: 66, endGameBargePoints: 6, foulPoints: 4 }, 79);
  assert.deepEqual(y2025, { auto: 9, teleop: 60, endgame: 6, fouls: 4, other: 0 });
});

test("2023 links count as other, and 2015 fouls take points away", () => {
  const links = frcParts(2023, { autoPoints: 43, teleopPoints: 71, endGameChargeStationPoints: 20, endGameParkPoints: 2, foulPoints: 15 }, 159);
  assert.deepEqual(links, { auto: 43, teleop: 49, endgame: 22, fouls: 15, other: 30 });
  const fouls = frcParts(2015, { auto_points: 0, teleop_points: 88, foul_points: 6 }, 82);
  assert.deepEqual(fouls, { auto: 0, teleop: 88, endgame: null, fouls: -6, other: 0 });
  assert.equal(sum(links), 159);
  assert.equal(sum(fouls), 82);
});

test("no split without a breakdown, a score or known fields", () => {
  assert.equal(frcParts(2026, null, 10), null);
  assert.equal(frcParts(2026, { totalAutoPoints: 0, totalTeleopPoints: 0 }, -1), null);
  assert.equal(frcParts(2030, { points: 5 }, 5), null);
});

test("FTC has a separate endgame only until 2023-24", () => {
  const old = ftcParts(2022, { autoPoints: 37, dcPoints: 46, totalPointsNp: 102, totalPoints: 112 });
  assert.deepEqual(old, { auto: 37, teleop: 46, endgame: 19, fouls: 10, other: 0 });
  const now = ftcParts(2025, { autoPoints: 39, dcPoints: 92, totalPointsNp: 131, totalPoints: 166 });
  assert.deepEqual(now, { auto: 39, teleop: 92, endgame: null, fouls: 35, other: 0 });
  assert.equal(sum(old), 112);
  assert.equal(sum(now), 166);
});
