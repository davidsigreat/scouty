import assert from "node:assert/strict";
import { test } from "node:test";
import { seasonIn, teamNumberIn } from "./address.ts";

test("team numbers are whole and short", () => {
  assert.equal(teamNumberIn("4270"), 4270);
  for (const bad of ["0", "-1", "1.5", "1e3", "99999999999", "abc", ""]) assert.equal(teamNumberIn(bad), null, bad);
});

test("seasons outside the range are left out", () => {
  assert.equal(seasonIn("2026", 1992, 2027), 2026);
  for (const bad of ["1.5", "1991", "2028", "20260", "abc", undefined, ["2026"]]) assert.equal(seasonIn(bad, 1992, 2027), null, String(bad));
});
