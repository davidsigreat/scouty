import assert from "node:assert/strict";
import { test } from "node:test";
import { versionOf } from "./version.ts";

test("a version changes only when the data does", () => {
  const ev = (red: number | null) => ({ name: "Event", matches: [{ slug: "qm1", red, note: undefined }] });
  assert.equal(versionOf(ev(null)), versionOf(ev(null)));
  // The cache drops undefined fields, which isn't a change.
  assert.equal(versionOf(ev(50)), versionOf(JSON.parse(JSON.stringify(ev(50)))));
  assert.notEqual(versionOf(ev(null)), versionOf(ev(50)));
});
