import assert from "node:assert/strict";
import { test } from "node:test";
import { bestCombined, biggestUpsets, parseSlug, percent, ranked, type Entry, type Odds, type Scored } from "./build.ts";

const entry = (n: number): Entry => ({ n, teams: [], against: [], score: null, match: "", href: "", event: "", eventHref: "" });

test("equal matches share a place", () => {
  assert.deepEqual(ranked([9, 8, 8, 7].map(entry)).map((r) => r.rank), [1, 2, 2, 4]);
  assert.equal(ranked(Array.from({ length: 30 }, (_, i) => entry(100 - i))).length, 10);
});

const s = (id: string, own: number, other: number): Scored => ({ id, own: { teams: [], clean: own, total: own }, other: { teams: [], clean: other, total: other } });

test("combined scores list each match once, and only ones that can't be beaten by a match we didn't get", () => {
  const top = [s("a", 100, 20), s("b", 90, 85), s("b", 85, 90), s("c", 80, 79)];
  // A missing match could have up to 80 + 80.
  assert.deepEqual(bestCombined(top, false).map((x) => [x.id, x.sum]), [["b", 175]]);
  assert.deepEqual(bestCombined(top, true).map((x) => x.id), ["b", "c", "a"]);
  assert.deepEqual(bestCombined([], false), []);
});

const odds = (key: string, redChance: number, redScore: number, blueScore: number): Odds => ({ key, red: [1], blue: [2], redChance, redScore, blueScore });

test("upsets come from both sides, least likely first", () => {
  const blue = [odds("a", 0.01, 5, 50), odds("b", 0.02, 50, 40), odds("c", 0.1, 30, 20)];
  const red = [odds("d", 0.99, 10, 12), odds("e", 0.95, 0, 12), odds("f", 0.9, 9, 9)];
  const list = biggestUpsets(blue, [...red, odds("g", 0.4, 9, 8)]);
  assert.deepEqual(list.map((u) => u.key), ["d", "b", "c"]);
  assert.deepEqual([list[0].winner, list[0].score], [[2], [12, 10]]);
  // The red list stops at 5%, so an upset at 10% could have bigger ones missing.
  assert.deepEqual(biggestUpsets(blue, red.slice(0, 2)).map((u) => u.key), ["d", "b"]);
});

test("reads match addresses and shows small chances", () => {
  assert.deepEqual(parseSlug("qm108"), { comp_level: "qm", set_number: 1, match_number: 108 });
  assert.deepEqual(parseSlug("sf11m1"), { comp_level: "sf", set_number: 11, match_number: 1 });
  assert.equal(parseSlug("nope"), null);
  assert.equal(percent(0.0071), "0.7%");
  assert.equal(percent(0.0001), "under 0.1%");
});
