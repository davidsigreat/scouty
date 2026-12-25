import assert from "node:assert/strict";
import { test } from "node:test";
import { tally, together } from "./shared-types.ts";

const m = (red: number[], blue: number[], redScore: number | null, blueScore: number | null) => ({ red, blue, redScore, blueScore });

test("counts wins against each other from either side, and results as partners", () => {
  const matches = [
    m([1, 9], [2, 8], 50, 40), // 1 beats 2
    m([2, 9], [1, 8], 50, 40), // 2 beats 1
    m([2, 9], [1, 8], 10, 40), // 1 beats 2
    m([1, 9], [2, 8], 20, 20),
    m([1, 2], [8, 9], 50, 40), // win together
    m([8, 9], [1, 2], 50, 40), // loss together
    m([1, 2], [8, 9], 0, 0),
    m([1, 2], [8, 9], null, null), // not played
    m([1, 9], [2, 8], 30, null),
  ];
  assert.deepEqual(tally(matches, 1, 2), { a: 2, b: 1, ties: 1, with: { wins: 1, losses: 1, ties: 1 } });
  assert.deepEqual(tally(matches, 2, 1), { a: 1, b: 2, ties: 1, with: { wins: 1, losses: 1, ties: 1 } });
  assert.equal(together(matches[5], 1, 2), true);
  assert.equal(together(matches[1], 1, 2), false);
});
