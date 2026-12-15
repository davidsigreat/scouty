import assert from "node:assert/strict";
import { test } from "node:test";
import { packPage, unpackRows } from "./pack.ts";
import type { ListRow, TeamPage } from "./types";

test("packed team pages come back the same, with gaps as null", () => {
  const row = (n: number, v: ListRow["v"]): ListRow => ({ n, name: "", place: "", tag: "", record: null, v });
  const page: TeamPage = { rows: [row(1, { a: 1, b: null }), row(2, { b: 0, c: 3 })], offset: 0, total: null, next: 50, error: null };
  const packed = packPage(page);
  assert.deepEqual(packed.keys, ["a", "b", "c"]);
  assert.equal(packed.next, 50);
  assert.deepEqual(unpackRows(packed).map((r) => r.v), [{ a: 1, b: null, c: null }, { a: null, b: 0, c: 3 }]);
  assert.deepEqual(unpackRows(packPage({ ...page, rows: [] })), []);
});
