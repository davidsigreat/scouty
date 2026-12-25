import assert from "node:assert/strict";
import { test } from "node:test";
import { leadOver, rateSeason, type RatedMatch } from "./rate.ts";

/** Teams 1 to 8, each worth 10 points per number, in every pairing a few times over. */
function season(): RatedMatch[] {
  const out: RatedMatch[] = [];
  const parts = (ids: number[]) => {
    const total = ids.reduce((n, t) => n + t * 10, 0);
    return [total, total * 0.25, total * 0.75, ids.includes(8) ? 1 : 0];
  };
  for (let i = 0; i < 400; i++) {
    const order = [1, 2, 3, 4, 5, 6, 7, 8].sort((a, b) => ((a * 31 + i * 17) % 13) - ((b * 31 + i * 17) % 13) || ((a + i) % 8) - ((b + i) % 8));
    out.push({ red: order.slice(0, 2), blue: order.slice(2, 4), redParts: parts(order.slice(0, 2)), blueParts: parts(order.slice(2, 4)) });
  }
  return out;
}

test("finds what each team adds to its alliance", () => {
  const { teams } = rateSeason(season());
  for (const [team, r] of teams) assert.ok(Math.abs(r.v[0] - team * 10) < 5, `team ${team}: ${r.v[0]}`);
});

test("auto and teleop add up to the total", () => {
  for (const r of rateSeason(season()).teams.values()) assert.ok(Math.abs(r.v[1] + r.v[2] - r.v[0]) < 1e-6);
});

test("a good last season gives a head start", () => {
  const one: RatedMatch[] = [{ red: [1, 2], blue: [3, 4], redParts: [100], blueParts: [100] }];
  const { teams } = rateSeason(one, (t) => (t === 1 ? 1 : undefined));
  assert.ok(teams.get(1)!.v[0] > teams.get(2)!.v[0]);
  assert.equal(teams.get(3)!.v[0], teams.get(4)!.v[0]);
});

test("lead over an average team, within limits", () => {
  assert.equal(leadOver(60, 80), 0.5);
  assert.equal(leadOver(-50, 80), -0.7);
  assert.equal(leadOver(900, 80), 3);
});
