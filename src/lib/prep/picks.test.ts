import assert from "node:assert/strict";
import { test } from "node:test";
import { rankPicks, weakestPart, type PickTeam } from "./picks.ts";

const t = (team: number, auto: number | null, teleop: number | null): PickTeam => ({
  team,
  name: "",
  rank: null,
  record: null,
  v: { total: auto === null || teleop === null ? null : auto + teleop, auto, teleop, endgame: null },
});
// Team 1 is the best in teleop and the worst in auto.
const all = [t(1, 2, 60), t(2, 30, 20), t(3, 5, 48), t(4, 12, 30), t(5, null, null)];

test("finds the alliance's weakest part among the event's teams", () => {
  assert.equal(weakestPart(all, [all[0]]), "auto");
  assert.equal(weakestPart(all, [all[1]]), "teleop");
  assert.equal(weakestPart(all, [all[4]]), null);
});

test("best fit favors teams that cover the weak part", () => {
  const order = (sort: "fit" | "total") => rankPicks(all, [1], sort, "auto").map((x) => x.team);
  assert.deepEqual(order("total"), [3, 2, 4, 5]);
  assert.deepEqual(order("fit"), [2, 3, 4, 5]);
});

test("leaves out teams that are gone", () => {
  assert.deepEqual(rankPicks(all, [1, 3], "teleop", null).map((x) => x.team), [4, 2, 5]);
});
