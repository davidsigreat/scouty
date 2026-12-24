import assert from "node:assert/strict";
import { test } from "node:test";
import { eventPageText, mainEventPath } from "./seo.ts";
import type { NEvent } from "./types";

const at = (patch: object = {}) =>
  ({
    program: "frc", basePath: "/frc/event/2026hiho", name: "Hawaii Regional", kind: { code: "RG" }, start: "2026-03-19", end: "2026-03-22", location: "Honolulu, HI, USA",
    live: false, preview: false, teams: [{}], matches: [{ redScore: 1 }], rankings: [{}], alliances: [{}], awards: [], ...patch,
  }) as unknown as NEvent;

test("each event page has its own title, with the year once", () => {
  assert.equal(eventPageText(at(), "").title, "2026 Hawaii Regional");
  assert.equal(eventPageText(at(), "rankings").title, "2026 Hawaii Regional rankings");
  assert.equal(eventPageText(at({ name: "Kona Classic 2026" }), "awards").title, "Kona Classic 2026 awards");
  assert.equal(eventPageText(at(), "awards").description, "2026 Hawaii Regional (FRC): winners, finalists and every award. Mar 19–22, 2026 · Honolulu, HI, USA.");
});

test("pages that show the same thing name one main address", () => {
  const path = (page: Parameters<typeof mainEventPath>[1], patch = {}) => mainEventPath(at(patch), page).replace("/frc/event/2026hiho", "") || "/";
  assert.equal(path("teams"), "/rankings", "one shared tab once it's over");
  assert.equal(path("teams", { live: true }), "/teams");
  assert.equal(path("results"), "/");
  assert.equal(path("results", { preview: true }), "/results", "the main page shows the preview");
  assert.equal(path("preview", { preview: true }), "/");
  assert.equal(path("awards", { kind: { noMatches: true }, matches: [], teams: [], rankings: [], awards: [] }), "/", "no tabs");
  assert.equal(path("bracket"), "/bracket");
});
