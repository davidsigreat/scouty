import assert from "node:assert/strict";
import { test } from "node:test";
import { logoFiles, matchId, matchOfId, remoteStandings, standings, toAwards, toMatches, toUtc, type RawHybrid, type RawRanking, type RawScores } from "./ftc-convert.ts";

type Side = { total: number; fouls?: number; teams: number[] };
const match = (n: number, red: Side, blue: Side, extra: Partial<RawHybrid> = {}, marks: Record<number, object> = {}): RawHybrid => ({
  tournamentLevel: "QUALIFICATION",
  series: 0,
  matchNumber: n,
  startTime: "2026-12-05T10:00:00",
  actualStartTime: null,
  postResultTime: "2026-12-05T10:05:00",
  scoreRedFinal: red.total,
  scoreRedFoul: red.fouls ?? 0,
  scoreRedAuto: 10,
  scoreBlueFinal: blue.total,
  scoreBlueFoul: blue.fouls ?? 0,
  scoreBlueAuto: 10,
  teams: [["Red", red.teams] as const, ["Blue", blue.teams] as const].flatMap(([color, list]) =>
    list.map((teamNumber, i) => ({ teamNumber, station: `${color}${i + 1}`, surrogate: false, noShow: false, dq: false, ...marks[teamNumber] })),
  ),
  ...extra,
});
const official = (teamNumber: number, rank: number, matchesPlayed: number, wins = 0): RawRanking => ({ teamNumber, rank, matchesPlayed, wins, losses: matchesPlayed - wins, ties: 0 });

test("local times become UTC, with daylight saving", () => {
  assert.equal(toUtc("2026-12-05T10:00:00", "America/New_York"), "2026-12-05T15:00:00.000Z");
  assert.equal(toUtc("2026-07-05T10:00:00", "America/New_York"), "2026-07-05T14:00:00.000Z");
  assert.equal(toUtc("0001-01-01T00:00:00", "America/New_York"), null);
  assert.equal(toUtc(null, "America/New_York"), null);
});

test("match ids go both ways", () => {
  for (const m of [
    { level: "Quals", series: 0, matchNum: 32 },
    { level: "Semis", series: 2, matchNum: 3 },
    { level: "Finals", series: 0, matchNum: 1 },
    { level: "DoubleElim", series: 10, matchNum: 2 },
  ] as const) {
    assert.deepEqual(matchOfId(matchId(m.level, m.series, m.matchNum)), m);
  }
});

test("fouls belong to the other alliance, or to its own score in 2020 and 2021", () => {
  const rows = [match(1, { total: 50, fouls: 0, teams: [1, 2] }, { total: 30, fouls: 20, teams: [3, 4] })];
  const now = toMatches(2026, rows, [], "UTC").matches[0].scores!;
  assert.deepEqual([now.red.clean, now.blue.clean], [30, 30]);
  const old = toMatches(2021, rows, [], "UTC").matches[0].scores!;
  assert.deepEqual([old.red.clean, old.blue.clean], [50, 50]);
});

test("a match that hasn't been played has no scores", () => {
  const { matches } = toMatches(2026, [match(1, { total: 0, teams: [1, 2] }, { total: 0, teams: [3, 4] }, { scoreRedFinal: null, scoreBlueFinal: null })], [], "UTC");
  assert.equal(matches[0].scores, null);
  assert.deepEqual(standings(2026, matches, []), []);
});

test("two alliances only play a final", () => {
  const playoff = (series: number, description: string) => match(1, { total: 5, teams: [1, 2] }, { total: 3, teams: [3, 4] }, { tournamentLevel: "PLAYOFF", series, description });
  assert.equal(toMatches(2026, [playoff(1, "Finals 1")], [], "UTC").matches[0].level, "Finals");
  assert.equal(toMatches(2026, [playoff(1, "Upper Bracket  Round 1 Match 1"), playoff(2, "Final Bracket  Round 2 Match 2")], [], "UTC").matches[1].level, "DoubleElim");
});

test("standings count wins and bonus points, without surrogate matches", () => {
  const rows = [
    match(1, { total: 50, teams: [1, 2] }, { total: 30, teams: [3, 4] }),
    match(2, { total: 40, teams: [1, 3] }, { total: 40, teams: [2, 4] }, {}, { 1: { surrogate: true }, 4: { dq: true } }),
  ];
  const scores: RawScores[] = [{ matchLevel: "QUALIFICATION", matchNumber: 1, alliances: [{ alliance: "Red", movementRP: true }, { alliance: "Blue", movementRP: false }] }];
  const { matches, bonus } = toMatches(2026, rows, scores, "UTC");
  assert.deepEqual(bonus, ["movementRP"]);
  const got = standings(2026, matches, []);
  assert.deepEqual(got.map((t) => [t.team, t.rank, t.rp, `${t.wins}-${t.losses}-${t.ties}`]), [
    [1, 1, 4, "1-0-0"],
    [2, 2, 2.5, "1-0-1"],
    [3, 3, 0.5, "0-1-1"],
    [4, 4, 0, "0-2-0"],
  ]);
});

test("FIRST's ranking wins, unless it covers a whole league or is behind", () => {
  const { matches } = toMatches(2026, [match(1, { total: 50, teams: [1, 2] }, { total: 30, teams: [3, 4] })], [], "UTC");
  const order = (played: number) => standings(2026, matches, [4, 3, 2, 1].map((t, i) => official(t, i + 1, played))).map((t) => t.team);
  assert.deepEqual(order(1), [4, 3, 2, 1]);
  assert.deepEqual(order(12), [1, 2, 3, 4]);
  assert.deepEqual(order(0), [1, 2, 3, 4]);
});

test("remote teams are ranked by their total points", () => {
  const solo = (team: number, points: number) =>
    match(1, { total: points, teams: [] }, { total: 0, teams: [] }, { scoreRedAuto: 0, scoreBlueAuto: 0, teams: [{ teamNumber: team, station: "1", surrogate: false, noShow: false, dq: null }] });
  assert.deepEqual(remoteStandings([solo(7, 10), solo(8, 25), solo(7, 20), solo(8, 0)]).map((t) => [t.team, t.rank, t.rp, t.avg]), [[7, 1, 30, 15], [8, 2, 25, 25]]);
});

test("students' names never get through", () => {
  const award = (awardId: number, name: string) => ({ awardId, name, series: 1, teamNumber: 7, person: "Sam Example" });
  assert.deepEqual(toAwards([award(10, "Dean's List Finalist"), award(2, "Compass Award"), award(11, "Inspire Award")]).map((a) => a.person), [null, "Sam Example", null]);
});

test("reads logos from FIRST's style sheet", () => {
  const css = `.team-7 { background-image: url("/ftc/2026/avatars/composed/7_0a1b2c3d-0000-4000-8000-000000000000") }\n.team-8 { color: red }`;
  assert.deepEqual([...logoFiles(css)], [[7, "/ftc/2026/avatars/composed/7_0a1b2c3d-0000-4000-8000-000000000000"]]);
});
