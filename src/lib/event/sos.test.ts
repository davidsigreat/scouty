import assert from "node:assert/strict";
import { test } from "node:test";
import { oprReady, sosRank, strengthOfSchedule } from "./sos.ts";

const q = (red: number[], blue: number[], surrogates: number[] = []) => ({ level: "qual" as const, red, blue, surrogates, redScore: 1 });
const ratings: Record<number, number> = { 1: 40, 2: 30, 3: 20, 4: 10, 5: 0 };
const rate = (t: number | string) => ratings[Number(t)] ?? null;
const teams = [1, 2, 3, 4, 5];

test("a schedule with every partner and opponent equally often is 0, for strong and weak teams alike", () => {
  // Every way to split four of the five teams into two pairs.
  const all = teams.flatMap((out) => {
    const [a, b, c, d] = teams.filter((t) => t !== out);
    return [q([a, b], [c, d]), q([a, c], [b, d]), q([a, d], [b, c])];
  });
  const sos = strengthOfSchedule(all, teams, rate, 2);
  assert.equal(sos.size, 5);
  for (const v of sos.values()) assert.ok(Math.abs(v) < 1e-9);
});

test("strong opponents and weak partners make it positive", () => {
  const sos = strengthOfSchedule([q([3, 5], [1, 2])], teams, rate, 2);
  // Opponents 70, partner 0, others average 20.
  assert.equal(sos.get(3), 50);
  assert.ok(sos.get(1)! < 0);
});

test("surrogate matches, playoffs and odd alliances are left out", () => {
  assert.equal(strengthOfSchedule([q([3, 5], [1, 2], [3])], teams, rate, 2).has(3), false);
  assert.equal(strengthOfSchedule([{ ...q([3, 5], [1, 2]), level: "playoff" }], teams, rate, 2).size, 0);
  assert.equal(strengthOfSchedule([q([3], [1])], teams, rate, 2).size, 0);
});

test("needs ratings for most teams", () => {
  assert.equal(strengthOfSchedule([q([3, 5], [1, 2])], teams, (t) => (Number(t) < 3 ? 1 : null), 2).size, 0);
  assert.equal(strengthOfSchedule([q([3, 5], [1, 2])], teams, (t) => (t === 5 ? null : 10), 2).get(3), 0);
});

test("OPR waits for about three matches each", () => {
  const m = q([1, 2], [3, 4]);
  assert.equal(oprReady([m, m], 4), false);
  assert.equal(oprReady([m, m, m], 4), true);
  assert.equal(oprReady([], 0), false);
});

test("rank 1 is the hardest", () => {
  assert.equal(sosRank([5, 1, null, -3], 5), 1);
  assert.equal(sosRank([5, 1, null, -3], -3), 3);
  assert.equal(sosRank([5], null), null);
});
