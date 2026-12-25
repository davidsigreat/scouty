import assert from "node:assert/strict";
import { test } from "node:test";
import type { NEvent } from "../event/types.ts";
import { captains, hasOdds, usualMatches } from "./odds.ts";

const kind = { code: "QL", label: "", tone: "qualifier" as const };
const match = (level: "qual" | "playoff", score: number | null) => ({ level, redScore: score, blueScore: score }) as NEvent["matches"][number];
const ev = (matches: NEvent["matches"], end = "2026-12-24T00:00:00") => ({ kind, end, teams: [{ number: 1 }] as NEvent["teams"], matches });
const today = "2026-12-24";

test("odds show before an event and until its last qualification match", () => {
  assert.equal(hasOdds(ev([]), today), true);
  assert.equal(hasOdds(ev([match("qual", null)]), today), true);
  assert.equal(hasOdds(ev([match("qual", 10), match("qual", null)]), today), true);
  assert.equal(hasOdds(ev([match("qual", 10)]), today), false);
  assert.equal(hasOdds(ev([match("qual", null), match("playoff", null)]), today), false);
});

test("no odds once an event is over, even if scores never came", () => {
  assert.equal(hasOdds(ev([], "2026-12-23"), today), false);
  assert.equal(hasOdds(ev([match("qual", null)], "2026-12-23"), today), false);
});

test("no odds without teams or matches to play", () => {
  assert.equal(hasOdds({ ...ev([]), teams: [] }, today), false);
  assert.equal(hasOdds({ ...ev([]), kind: { ...kind, noMatches: true } }, today), false);
});

test("captains and matches per team", () => {
  assert.deepEqual([12, 20, 21, 40, 41].map((n) => captains("ftc", n)), [4, 4, 6, 6, 8]);
  assert.deepEqual([18, 24, 60].map((n) => captains("frc", n)), [6, 8, 8]);
  assert.deepEqual([usualMatches("frc", "DE"), usualMatches("frc", "RG"), usualMatches("ftc", "QL")], [12, 10, 5]);
});
