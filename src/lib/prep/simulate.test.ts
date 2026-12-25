import assert from "node:assert/strict";
import { test } from "node:test";
import { drawSchedule, simulateRanks, type SimInput, type SimMatch } from "./simulate.ts";

const team = (n: number, epa: number) => ({ team: n, epa, bonus: [] });
const match = (red: number[], blue: number[], score: [number, number] | null = null, surrogates: number[] = []): SimMatch => ({
  red,
  blue,
  surrogates,
  redScore: score?.[0] ?? null,
  blueScore: score?.[1] ?? null,
  redBonus: null,
  blueBonus: null,
});
const base: Omit<SimInput, "teams" | "matches"> = { size: 2, perTeam: 5, cut: 4, winPoints: 3, runs: 500, win: (r, b) => (r === b ? 0.5 : r > b ? 0.9 : 0.1) };
const eight = [80, 70, 60, 50, 40, 30, 20, 10].map((epa, i) => team(i + 1, epa));

test("without a schedule, stronger teams finish higher", () => {
  const odds = simulateRanks({ ...base, teams: eight, matches: [] });
  assert.equal(odds[0].team, 1);
  assert.equal(odds.at(-1)!.team, 8);
  assert.ok(odds[0].top > 0.8 && odds.at(-1)!.top < 0.2);
  assert.ok(Math.abs(odds.reduce((n, o) => n + o.top, 0) - 4) < 1e-9);
  assert.ok(Math.abs(odds.reduce((n, o) => n + o.first, 0) - 1) < 1e-9);
  assert.ok(odds.every((o) => o.best <= o.average + 1 && o.worst >= o.average - 1));
});

test("the same input always gives the same odds", () => {
  const run = () => simulateRanks({ ...base, teams: eight, matches: [] });
  assert.deepEqual(run(), run());
});

test("results so far count, and only the rest is played", () => {
  // The two weakest teams already won three times; one match is left.
  const matches = [match([7, 8], [1, 2], [50, 10]), match([7, 8], [3, 4], [50, 10]), match([7, 8], [5, 6], [50, 10]), match([1, 2], [3, 4])];
  const odds = simulateRanks({ ...base, teams: eight, matches });
  assert.deepEqual(odds.slice(0, 2).map((o) => o.team).sort(), [7, 8]);
  assert.equal(odds.find((o) => o.team === 7)!.top, 1);
});

test("a finished schedule has nothing to predict", () => {
  assert.deepEqual(simulateRanks({ ...base, teams: eight, matches: [match([1, 2], [3, 4], [5, 1])] }), []);
  assert.deepEqual(simulateRanks({ ...base, teams: eight.slice(0, 3), matches: [] }), []);
});

test("a surrogate's extra match doesn't count for it", () => {
  const odds = simulateRanks({ ...base, teams: eight, matches: [match([8, 1], [2, 3], [50, 10], [8]), match([4, 5], [6, 7])] });
  assert.equal(odds.find((o) => o.team === 8)!.first, 0);
  assert.equal(odds.find((o) => o.team === 1)!.first > 0, true);
});

test("bonus ranking points can lift a weaker team", () => {
  const teams = eight.map((t) => ({ ...t, bonus: [t.team === 8 ? 3 : -3] }));
  const plain = simulateRanks({ ...base, teams: eight, matches: [] }).find((o) => o.team === 8)!;
  assert.ok(simulateRanks({ ...base, teams, matches: [] }).find((o) => o.team === 8)!.average < plain.average);
});

test("drawn schedules are fair: nobody plays twice in a match, everyone plays the same number", () => {
  let x = 1;
  const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647;
  for (const [teams, size] of [[13, 2], [37, 3], [6, 3], [24, 2]]) {
    const s = drawSchedule(teams, 5, size, rnd);
    const count = new Array(teams).fill(0);
    for (const m of s) {
      assert.equal(new Set(m.teams).size, size * 2);
      m.teams.forEach((t, i) => !m.extra[i] && count[t]++);
    }
    assert.ok(count.every((c) => c === 5), `${teams} teams: ${count}`);
  }
});
