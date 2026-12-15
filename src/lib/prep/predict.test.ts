import assert from "node:assert/strict";
import { test } from "node:test";
import { allianceSum, parseAlliance, winChance } from "./predict.ts";

test("win chance is even for equal alliances and symmetric", () => {
  assert.equal(winChance("ftc", 80, 80, null), 0.5);
  assert.equal(winChance("frc", 80, 80, 90), 0.5);
  const p = winChance("ftc", 120, 80, null)!;
  assert.ok(p > 0.6 && p < 0.9);
  assert.ok(Math.abs(p + winChance("ftc", 80, 120, null)! - 1) < 1e-9);
});

test("FRC matches a Statbotics prediction (2026mibel_qm63)", () => {
  assert.ok(Math.abs(winChance("frc", 55.64, 99.44, 93.78)! - 0.3434) < 0.01);
});

test("no chance without data, and never a certainty", () => {
  assert.equal(winChance("ftc", null, 80, null), null);
  assert.equal(winChance("frc", 90, 80, null), null);
  assert.equal(winChance("ftc", 500, 1, null), 0.99);
});

test("sums need every team", () => {
  const t = (total: number | null) => ({ v: { total, auto: null, teleop: null, endgame: null } });
  assert.equal(allianceSum([t(10), t(5.5)], "total"), 15.5);
  assert.equal(allianceSum([t(10), t(null)], "total"), null);
  assert.equal(allianceSum([], "total"), null);
});

test("reads alliances from the address", () => {
  assert.deepEqual(parseAlliance("4270,4414b,4270,x,-1,254,1", 3), [4270, "4414B", 254]);
  assert.deepEqual(parseAlliance(null, 2), []);
});
