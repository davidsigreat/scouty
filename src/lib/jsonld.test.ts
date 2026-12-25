import assert from "node:assert/strict";
import { test } from "node:test";
import { eventFacts, factsJson, teamFacts } from "./jsonld.ts";

const SITE = "https://example.org";
const event = { program: "ftc" as const, basePath: "/ftc/event/2026/USHICMP", name: "Hawaii Championship", start: "2027-02-06", end: "2027-02-07", location: "Honolulu, HI, USA" };

test("a team's name can't end the script tag", () => {
  const json = factsJson(teamFacts(SITE, { program: "frc", number: 1, name: "</script><script>alert(1)", location: "", website: "javascript:alert(1)" }));
  assert.ok(!json.includes("<"));
  assert.ok(!json.includes("sameAs"), "only web addresses");
  assert.equal(JSON.parse(json)["@graph"][0].alternateName[0], "</script><script>alert(1)");
});

test("an event has its dates and place, and is left out without a place", () => {
  const [facts, trail] = eventFacts(SITE, event) as Record<string, unknown>[];
  assert.equal(facts.startDate, "2027-02-06");
  assert.equal(facts.url, `${SITE}/ftc/event/2026/USHICMP`);
  assert.equal((trail.itemListElement as unknown[]).length, 3);
  assert.deepEqual(eventFacts(SITE, { ...event, location: "" }).map((f) => f["@type"]), ["BreadcrumbList"]);
});
