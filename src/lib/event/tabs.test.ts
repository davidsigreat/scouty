import assert from "node:assert/strict";
import { test } from "node:test";
import type { NEvent } from "./types";
import { hasPreview } from "./tabs.ts";

const ev = (scores: (number | null)[], teams = 2, noMatches?: true) =>
  ({ kind: { noMatches }, teams: Array(teams).fill({}), matches: scores.map((redScore) => ({ redScore })) }) as unknown as NEvent;

test("previews last until the first score is in", () => {
  assert.equal(hasPreview(ev([]), true), true);
  assert.equal(hasPreview(ev([null, null]), true), true, "a schedule isn't a result");
  assert.equal(hasPreview(ev([0, null]), true), false, "a score of 0 is a result");
});

test("no preview without teams, for past seasons, or where nobody plays", () => {
  assert.equal(hasPreview(ev([], 0), true), false);
  assert.equal(hasPreview(ev([]), false), false);
  assert.equal(hasPreview(ev([], 2, true), true), false);
});
