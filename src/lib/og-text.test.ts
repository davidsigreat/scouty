import assert from "node:assert/strict";
import { test } from "node:test";
import { drawable } from "./og-text.ts";

test("leaves out Arabic and keeps everything else as it is", () => {
  assert.equal(drawable("Libya Championship - بطولة ليبيا"), "Libya Championship");
  assert.equal(drawable("بطولة"), "");
  assert.equal(drawable("Équipe  台灣 - 1"), "Équipe  台灣 - 1");
});
