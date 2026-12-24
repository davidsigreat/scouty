import assert from "node:assert/strict";
import { test } from "node:test";
import { teamDescription } from "./describe.ts";

test("a team's description has its season so far, or leaves it out", () => {
  const record = { wins: 38, losses: 23, ties: 0 };
  const epa = { label: "EPA", value: 75.31, rank: 120, count: 3714 };
  assert.equal(teamDescription("Honolulu, USA", { seasonLabel: "2026", record, stat: epa }), "Honolulu, USA. 2026 season: 38-23-0 record, EPA 75.3 (#120 of 3714). Every match, event and award.");
  assert.equal(teamDescription("", { seasonLabel: "2026–27", record: { wins: 0, losses: 0, ties: 0 }, stat: { ...epa, label: "Best npOPR", rank: null } }), "2026–27 season: best OPR 75.3. Every match, event and award.");
  assert.equal(teamDescription("Honolulu, USA", null), "Honolulu, USA. Record, stats, matches and awards.");
});
