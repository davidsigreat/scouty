import assert from "node:assert/strict";
import { test } from "node:test";
import type { NEvent } from "./types";
import { combinesTeams, eventTabs, hasPicks, hasPrediction, hasPreview } from "./tabs.ts";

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

test("match prediction shows until the final is decided", () => {
  const final = (redScore: number | null, blueScore: number | null) => ({ level: "playoff", finalsLevel: true, winsNeeded: 2, redScore, blueScore });
  const at = (patch = {}) => ({ kind: { code: "QL" }, preview: false, live: true, teams: [{}], rankings: [], alliances: [], awards: [], matches: [], ...patch }) as unknown as NEvent;
  assert.equal(hasPrediction(at({ live: false, preview: true })), true);
  assert.equal(hasPrediction(at({ live: false })), false, "over");
  assert.equal(hasPrediction(at({ teams: [] })), false);
  assert.equal(hasPrediction(at({ matches: [final(90, 80), final(null, null)] })), true);
  assert.equal(hasPrediction(at({ matches: [final(90, 80), final(70, 80)] })), true, "one win each");
  assert.equal(hasPrediction(at({ matches: [final(90, 80), final(70, 80), final(90, 80)] })), false);
  assert.deepEqual(eventTabs(at({ preview: true })).slice(0, 3), ["preview", "prediction", "results"]);
  assert.deepEqual(eventTabs(at()).slice(0, 2), ["results", "prediction"]);
});

test("teams and rankings share a tab once the event is over", () => {
  const at = (patch: object) => ({ kind: { code: "LM" }, preview: false, live: false, teams: [{}], rankings: [{}], alliances: [], awards: [], matches: [], ...patch }) as unknown as NEvent;
  assert.deepEqual(eventTabs(at({})), ["results", "standings", "awards", "insights"]);
  assert.deepEqual(eventTabs(at({ live: true })), ["results", "prediction", "rankings", "awards", "teams", "insights"]);
  assert.deepEqual(eventTabs(at({ program: "ftc", kind: { code: "CH" }, basePath: "/ftc/event/2026/USHICMP", alliances: [{}] })), ["results", "standings", "awards", "advancement", "insights"]);
  assert.equal(combinesTeams(at({ rankings: [] })), false, "no rankings to combine");
  assert.deepEqual(eventTabs(at({ kind: { noMatches: true }, awards: [{}] })), ["about", "standings", "awards"]);
});
