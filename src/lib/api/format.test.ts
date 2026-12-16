import assert from "node:assert/strict";
import { test } from "node:test";
import { eventIdFromHref, eventStatus, hitOut, matchOut, parseEventId } from "./format.ts";

test("event ids are the same shape for both programs", () => {
  assert.deepEqual(parseEventId("frc", "2026HIHO"), { season: 2026, code: "hiho", id: "2026hiho" });
  assert.deepEqual(parseEventId("ftc", "2025ushicmp"), { season: 2025, code: "USHICMP", id: "2025USHICMP" });
  for (const bad of ["", "2026", "hiho", "2026hi-ho", "2026/hiho"]) assert.equal(parseEventId("frc", bad), null);
});

test("links turn into event ids", () => {
  assert.equal(eventIdFromHref("/frc/event/2026hiho"), "2026hiho");
  assert.equal(eventIdFromHref("/ftc/event/2025/USHICMP"), "2025USHICMP");
});

test("an event is live on its first and last day", () => {
  assert.equal(eventStatus("2026-03-04", "2026-03-07", "2026-03-03"), "upcoming");
  assert.equal(eventStatus("2026-03-04", "2026-03-07", "2026-03-04"), "live");
  assert.equal(eventStatus("2026-03-04", "2026-03-07T00:00:00", "2026-03-07"), "live");
  assert.equal(eventStatus("2026-03-04", "2026-03-07", "2026-03-08"), "past");
});

test("matches name their bonus ranking points, and unplayed ones have none", () => {
  const base = {
    key: "2026hiho_qm1", slug: "qm1", label: "Q1", level: "qual" as const, series: null, seriesLabel: null, order: 0, time: "2026-03-05T18:00:00.000Z", timeKind: "actual" as const,
    winsNeeded: 1 as const, finalsLevel: false, red: [1, 2, 3], blue: [4, 5, "6B"], surrogates: [3],
  };
  const played = matchOut({ ...base, redScore: 10, blueScore: 0, redBonus: [true, false], blueBonus: [false, false] }, "2026hiho", ["A", "B"]);
  assert.deepEqual(played.red, { teams: [1, 2, 3], score: 10, points: null, bonusRankingPoints: { A: true, B: false } });
  assert.equal(played.blue.score, 0);
  assert.equal(matchOut({ ...base, redScore: null, blueScore: null }, "2026hiho", ["A"]).red.bonusRankingPoints, null);
});

test("FRC splits and videos come from the extras, FTC splits from the match", () => {
  const points = { auto: 1, teleop: 2, endgame: 3, fouls: 4, other: 0 };
  const m = {
    key: "k", slug: "qm1", label: "Q1", level: "qual" as const, series: null, seriesLabel: null, order: 0, time: "2026-03-05T18:00:00.000Z", timeKind: "actual" as const,
    winsNeeded: 1 as const, finalsLevel: false, red: [1], blue: [2], surrogates: [], redScore: 10, blueScore: 0,
  };
  const videos = [{ youtubeId: "x", url: "https://www.youtube.com/watch?v=x" }];
  const frc = matchOut(m, "2026hiho", [], { red: points, blue: null, videos });
  assert.deepEqual([frc.red.points, frc.blue.points, frc.videos], [points, null, videos]);
  const ftc = matchOut({ ...m, redParts: points }, "2025USHICMP", []);
  assert.deepEqual([ftc.red.points, ftc.videos], [points, []]);
});

test("search hits drop the number from a team's name", () => {
  const hit = hitOut({ program: "frc", href: "/frc/team/254", team: 254, title: "254 · The Cheesy Poofs" });
  assert.deepEqual(hit, { kind: "team", program: "frc", number: 254, name: "The Cheesy Poofs", location: null });
});
