import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_SUGGESTIONS, suggestTeams } from "./suggest.ts";

const teams = [42, 4, 4270, 427, 4271, 254, 42700].map((team) => ({ team, name: `Team ${team}` }));
const numbers = (prefix: string, strength?: (n: number) => number | null) => suggestTeams(teams, prefix, strength).map((t) => t.team);

test("suggests teams whose number starts with what's typed", () => {
  assert.deepEqual(numbers("427"), [427, 4270, 4271, 42700]);
  assert.deepEqual(numbers("9"), []);
  assert.deepEqual(numbers(""), []);
  assert.deepEqual(numbers("abc"), []);
});

test("the exact number comes first, then the strongest teams", () => {
  const epa: Record<number, number> = { 4271: 100, 4270: 50 };
  assert.deepEqual(numbers("42", (n) => epa[n] ?? null), [42, 4271, 4270, 427, 42700]);
});

test("leaves out unused numbers, except one typed in full", () => {
  const list = [{ team: 22503, name: "Non Active Team" }, { team: 22505, name: "Bunger Wolves" }, { team: 22547, name: "N/A" }, { team: 22548, name: "Nations" }];
  assert.deepEqual(suggestTeams(list, "225").map((t) => t.team), [22505, 22548]);
  assert.deepEqual(suggestTeams(list, "22503").map((t) => t.team), [22503]);
});

test("keeps the list short", () => {
  const many = Array.from({ length: 50 }, (_, i) => ({ team: 1000 + i, name: "x" }));
  assert.equal(suggestTeams(many, "1").length, MAX_SUGGESTIONS);
});
