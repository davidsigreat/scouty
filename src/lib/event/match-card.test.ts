import assert from "node:assert/strict";
import { test } from "node:test";
import { matchImage, matchText, matchTitle } from "./match-card.ts";

const base = { label: "Q-18", level: "qual" as const, seriesLabel: null as string | null, finalsLevel: false, winsNeeded: 1 as 1 | 2 };
const playoff = { ...base, level: "playoff" as const };

test("names matches in full, for both programs", () => {
  assert.equal(matchTitle(base), "Qualification 18");
  assert.equal(matchTitle({ ...base, label: "Q6" }), "Qualification 6");
  assert.equal(matchTitle({ ...playoff, label: "M11", seriesLabel: "Match 11" }), "Playoff match 11");
  assert.equal(matchTitle({ ...playoff, label: "M11 (replay)", seriesLabel: "Match 11" }), "Playoff match 11 (replay)");
  assert.equal(matchTitle({ ...playoff, label: "F2", seriesLabel: "Finals", finalsLevel: true, winsNeeded: 2 }), "Final 2");
  assert.equal(matchTitle({ ...playoff, label: "SF2-1", seriesLabel: "Semifinal 2", winsNeeded: 2 }), "Semifinal 2, game 1");
});

test("the picture's address changes with the score", () => {
  const ev = { basePath: "/ftc/event/2026/USHICMP" };
  assert.equal(matchImage(ev, { slug: "18", redScore: null, blueScore: null }), "/og/match/ftc/2026/USHICMP/18");
  assert.equal(matchImage(ev, { slug: "18", redScore: 191, blueScore: 139 }), "/og/match/ftc/2026/USHICMP/18?score=191-139");
  assert.equal(matchImage({ basePath: "/frc/event/2026hiho" }, { slug: "qm6", redScore: 0, blueScore: 0 }), "/og/match/frc/2026hiho/qm6?score=0-0");
});

test("describes the alliances, with scores once they're in", () => {
  const ev = { name: "Hawaii Championship", end: "2026-12-13" };
  const m = { ...base, red: [22536, 22492], blue: [7438, 36076], redScore: 191, blueScore: 139 };
  assert.equal(matchText(ev, m).description, "Red 22536, 22492: 191. Blue 7438, 36076: 139.");
  assert.equal(matchText(ev, { ...m, redScore: null, blueScore: null }).description, "Red 22536, 22492. Blue 7438, 36076.");
  assert.equal(matchText(ev, m).title, "Qualification 18 · 2026 Hawaii Championship");
});
