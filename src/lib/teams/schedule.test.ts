import assert from "node:assert/strict";
import { test } from "node:test";
import { allianceAward } from "../event/awards.ts";
import { rankPreview, topIn } from "../event/preview-rank.ts";
import { lastMatch, pickEvents, upcomingMatch } from "./schedule.ts";

const ev = (id: string, start: string, end: string, noMatches = false) => ({ id, name: id, href: "", start, end, where: "", noMatches });

test("picks the live, next and past events", () => {
  const r = pickEvents(
    [ev("later", "2027-04-07", "2027-04-10"), ev("old", "2026-03-04", "2026-03-07"), ev("now", "2026-12-14", "2026-12-15"), ev("next", "2027-03-18", "2027-03-20"), ev("recent", "2026-12-12", "2026-12-12"), ev("kickoff", "2026-12-20", "2026-12-20", true)],
    "2026-12-15",
  );
  assert.deepEqual(r.live.map((e) => e.id), ["now"]);
  assert.equal(r.next?.id, "next");
  assert.deepEqual(r.past.map((e) => e.id), ["recent", "old"]);
});

const m = (order: number, red: number[], blue: number[], redScore: number | null, blueScore: number | null) => ({ slug: `q${order}`, label: `Q-${order}`, order, red, blue, redScore, blueScore });

test("finds a team's last played match, its own score first", () => {
  const list = [m(3, [1, 2], [7, 8], null, null), m(2, [5, 6], [1, 4], 10, 30), m(1, [1, 2], [3, 4], 50, 20)];
  assert.deepEqual(lastMatch(list, 1), { slug: "q2", label: "Q-2", us: 30, them: 10, result: "W" });
  assert.equal(lastMatch(list, 5)?.result, "L");
  assert.equal(lastMatch([m(1, [1], [2], 0, 0)], 2)?.result, "T");
  assert.equal(lastMatch(list, 7), null);
});

test("only alliance awards count as winning an event", () => {
  for (const n of ["Regional Winners", "District Event Winner", "Championship Division Winner", "Winning Alliance", "Division Winner"]) assert.equal(allianceAward(n), "winner", n);
  for (const n of ["Regional Finalists", "Championship Finalist", "Finalist Alliance"]) assert.equal(allianceAward(n), "finalist", n);
  for (const n of ["Woodie Flowers Finalist Award", "FIRST Impact Award Finalist", "FIRST Leadership Award Finalist", "FIRST Dean's List Finalist Award", "Dean's List Winner", "Inspire Award"]) assert.equal(allianceAward(n), null, n);
});

test("ranks a preview with ties, and teams without matches last", () => {
  const row = (team: number, total: number | null, auto: number | null = total) => ({ team, name: "", record: null, v: { total, auto, teleop: null, endgame: null } });
  const rows = rankPreview([row(9, null), row(3, 20), row(1, 50, 5), row(2, 20, 30), row(4, 10), row(8, null)]);
  assert.deepEqual(rows.map((r) => [r.team, r.rank]), [[1, 1], [2, 2], [3, 2], [4, 4], [8, null], [9, null]]);
  assert.deepEqual(topIn(rows, "auto", 2).map((r) => r.team), [2, 3]);
  assert.deepEqual(topIn(rows, "teleop"), []);
});

const at = (order: number, time: string | null, teams: [number[], number[]], score: number | null = null) => ({ order, time, red: teams[0], blue: teams[1], redScore: score, blueScore: score });
const NOW = Date.parse("2026-12-12T18:00:00Z");

test("finds a team's next match and how many are before it", () => {
  const list = [
    at(0, "2026-12-12T17:40:00Z", [[1, 2], [3, 4]], 10),
    at(1, "2026-12-12T17:50:00Z", [[5, 6], [7, 8]]),
    at(2, "2026-12-12T18:00:00Z", [[5, 1], [7, 3]]),
    at(3, "2026-12-12T18:10:00Z", [[1, 8], [2, 4]]),
  ];
  const next = upcomingMatch(list, 1, NOW);
  assert.equal(next?.match.order, 2);
  assert.equal(next?.ahead, 1);
  assert.equal(upcomingMatch(list, 5, NOW)?.ahead, 0);
  assert.equal(upcomingMatch(list, 99, NOW), null);
});

test("skips matches that were likely played but never scored", () => {
  const teams: [number[], number[]] = [[1, 2], [3, 4]];
  // No scores posted all day: go by the clock, and don't guess how many are left.
  const unscored = [at(0, "2026-12-12T14:00:00Z", teams), at(1, "2026-12-12T18:05:00Z", teams)];
  assert.deepEqual([upcomingMatch(unscored, 1, NOW)?.match.order, upcomingMatch(unscored, 1, NOW)?.ahead], [1, null]);
  // The event is over, with its scores still missing.
  assert.equal(upcomingMatch(unscored, 1, NOW + 24 * 3600_000), null);
  // Later matches have scores, so this one was passed over.
  const passed = [at(0, null, teams), at(1, null, [[5, 6], [7, 8]], 1), at(2, null, [[5, 6], [7, 8]], 1), at(3, null, [[5, 6], [7, 8]], 1)];
  assert.equal(upcomingMatch(passed, 1, NOW), null);
});
