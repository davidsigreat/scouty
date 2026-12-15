import assert from "node:assert/strict";
import { test } from "node:test";
import { bestEvent, countAwards, eventResult, ordinal, type RecapEvent } from "./recap-pick.ts";

const e = (name: string, finish: RecapEvent["finish"], rank: number | null, teams = 40, awards: string[] = []): RecapEvent => ({ name, finish, rank, teams, awards });

test("a win beats a high rank, and rank counts by field size", () => {
  assert.equal(bestEvent([e("a", null, 1), e("b", "winner", 12), e("c", "finalist", 2)])!.name, "b");
  assert.equal(bestEvent([e("small", null, 4, 10), e("big", null, 5, 60)])!.name, "big");
  assert.equal(bestEvent([e("none", null, null)]), null);
});

test("describes a result", () => {
  assert.equal(eventResult(e("a", "winner", 3, 41)), "Winner · ranked 3rd of 41");
  assert.equal(eventResult(e("a", null, 11, 41)), "Ranked 11th of 41");
  assert.deepEqual([1, 2, 3, 4, 12, 21, 113].map(ordinal), ["1st", "2nd", "3rd", "4th", "12th", "21st", "113th"]);
});

test("counts repeated awards", () => {
  assert.deepEqual(countAwards([e("a", null, 1, 9, ["Think", "Inspire"]), e("b", null, 1, 9, ["Inspire"])]), ["Inspire ×2", "Think"]);
});
