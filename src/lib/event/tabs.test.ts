import assert from "node:assert/strict";
import { test } from "node:test";
import type { NEvent } from "./types";
import { hasPicks, hasPreview } from "./tabs.ts";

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

test("alliance picks show until playoffs, and only where alliances are picked", () => {
  const at = (code: string, patch = {}) => ({ kind: { code }, preview: false, rankings: [{}], alliances: [], matches: [], ...patch }) as unknown as NEvent;
  assert.equal(hasPicks(at("QL")), true);
  assert.equal(hasPicks(at("LM")), false, "league meets have no playoffs");
  assert.equal(hasPicks(at("QL", { rankings: [] })), false, "nothing to base picks on");
  assert.equal(hasPicks(at("QL", { rankings: [], preview: true })), true);
  assert.equal(hasPicks(at("RG", { alliances: [{}] })), false);
  assert.equal(hasPicks(at("QL", { matches: [{ level: "playoff", redScore: 90 }] })), false);
});
