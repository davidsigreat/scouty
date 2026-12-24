import assert from "node:assert/strict";
import { test } from "node:test";
import { reportHref } from "./report.ts";

test("a report keeps the page's whole address, filters included", () => {
  const page = "https://alliancescope.app/teams?program=frc&q=a+b#list";
  const url = new URL(reportHref("me@example.com", page));
  assert.equal(url.pathname, "me@example.com");
  assert.deepEqual([...url.searchParams.keys()], ["subject", "body"]);
  assert.equal(url.searchParams.get("body")!.split("\n")[0], `Page: ${page}`);
});
