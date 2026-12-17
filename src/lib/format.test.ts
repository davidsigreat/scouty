import assert from "node:assert/strict";
import { test } from "node:test";
import { precise } from "./format.ts";

test("precise gives up to three decimals, only when they add something", () => {
  assert.equal(precise(81.14573), "81.146");
  assert.equal(precise(-1.25), "-1.25");
  assert.equal(precise(1612.4, 0), "1612.4");
  assert.equal(precise(0.66, 2), undefined);
  assert.equal(precise(12), undefined);
  assert.equal(precise(-0.0001), undefined);
  assert.equal(precise(null), undefined);
});
