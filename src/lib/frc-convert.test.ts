import assert from "node:assert/strict";
import { test } from "node:test";
import { awardType, frcAlliances, frcAwards, frcMatches, frcTeamInfo, joinMatches, joinTeam, type RawFrcMatch } from "./frc-convert.ts";

const raw = (matchNumber: number, red: number | null, blue: number | null, over: Partial<RawFrcMatch> = {}): RawFrcMatch => ({
  matchNumber,
  startTime: "2026-03-28T13:30:00",
  actualStartTime: red === null ? null : "2026-03-28T13:36:53.997",
  scoreRedFinal: red,
  scoreBlueFinal: blue,
  teams: ["Blue2", "Blue1", "Red3", "Red1", "Red2", "Blue3"].map((station) => ({ station, teamNumber: Number(station.at(-1)) + (station.startsWith("Red") ? 0 : 3), surrogate: station === "Red2" })),
  ...over,
});
const convert = (level: "qual" | "playoff", list: RawFrcMatch[], scores = [] as Parameters<typeof frcMatches>[3]) => frcMatches("2026iacf", level, list, scores, "America/Chicago");

test("matches get TBA's keys, station order and UTC times", () => {
  const [m] = convert("qual", [raw(7, 40, 30)]);
  assert.equal(m.key, "2026iacf_qm7");
  assert.deepEqual(m.alliances.red, { score: 40, team_keys: ["frc1", "frc2", "frc3"], surrogate_team_keys: ["frc2"] });
  assert.deepEqual(m.alliances.blue.team_keys, ["frc4", "frc5", "frc6"]);
  assert.equal(m.winning_alliance, "red");
  assert.equal(new Date(m.actual_time! * 1000).toISOString(), "2026-03-28T18:36:53.000Z");
});

test("playoffs: 13 bracket matches, then finals; a final that isn't needed is left out", () => {
  const keys = (list: RawFrcMatch[]) => convert("playoff", list).map((m) => m.key.split("_")[1]);
  assert.deepEqual(keys([raw(1, 5, 6), raw(13, 5, 6), raw(14, 5, 6), raw(15, 5, 6), raw(16, null, null)]), ["sf1m1", "sf13m1", "f1m1", "f1m2"]);
  assert.deepEqual(keys([raw(16, 5, 6)]), ["f1m3"]);
  assert.deepEqual(keys([raw(9, null, null, { teams: [] })]), []);
});

test("an unplayed match has no score, winner or breakdown", () => {
  const [m] = convert("qual", [raw(1, null, null)], [{ matchNumber: 1, alliances: [{ alliance: "Red", rp: 0 }, { alliance: "Blue", rp: 0 }] }]);
  assert.equal(m.alliances.red.score, -1);
  assert.equal(m.winning_alliance, "");
  assert.equal(m.score_breakdown, null);
  assert.equal(m.actual_time, null);
});

test("TBA adds videos and expected times, never a different score", () => {
  const first = convert("qual", [raw(1, 40, 30), raw(2, null, null)], [{ matchNumber: 1, alliances: [{ alliance: "Red", totalPoints: 40 }, { alliance: "Blue", totalPoints: 30 }] }]);
  const tba = first.map((m) => ({ ...m, predicted_time: 99, videos: [{ type: "youtube", key: "abc" }], score_breakdown: { red: { totalPoints: 1, extra: 2 }, blue: { totalPoints: 1 } } }));
  tba[0].alliances = { red: { ...first[0].alliances.red, score: 1 }, blue: { ...first[0].alliances.blue, score: 1 } };
  const [a, b] = joinMatches(first, tba);
  assert.equal(a.alliances.red.score, 40);
  assert.deepEqual(a.score_breakdown, { red: { totalPoints: 40, extra: 2 }, blue: { totalPoints: 30 } });
  assert.equal(a.videos.length, 1);
  assert.equal(b.predicted_time, 99);
});

test("TBA's result is used until FIRST has one, and its replays and extra matches are kept", () => {
  const [open] = convert("qual", [raw(1, null, null)]);
  const [done] = convert("qual", [raw(1, 9, 8)]);
  assert.equal(joinMatches([open], [done])[0].alliances.red.score, 9);
  const [sf] = convert("playoff", [raw(3, 9, 8)]);
  const tie = { ...sf, alliances: { red: { ...sf.alliances.red, score: 5 }, blue: { ...sf.alliances.blue, score: 5 } } };
  const replay = { ...sf, key: "2026iacf_sf3m2", match_number: 2 };
  assert.deepEqual(joinMatches([sf], [tie, replay]).map((m) => [m.key, m.alliances.red.score]), [["2026iacf_sf3m1", 5], ["2026iacf_sf3m2", 9]]);
});

test("student awards are never taken for one that shows names", () => {
  const shown = new Set([3, 5]);
  for (const name of ["FIRST Leadership Award Finalist", "FIRST Dean's List Finalist Award", "FIRST Dean’s List Award", "District Championship FIRST Leadership Award Semi-Finalist"]) assert.equal(awardType(name), 4, name);
  assert.ok(!shown.has(awardType("Some New Student Award")));
  assert.equal(awardType("Woodie Flowers Finalist Award"), 3);
  assert.equal(awardType("Volunteer of the Year"), 5);
  assert.equal(awardType("Regional Winners"), 1);
  assert.equal(awardType("Regional FIRST Impact Award"), 0);
  assert.equal(awardType("FIRST Impact Award Finalist"), 69);
});

test("awards are grouped, with winners in pick order", () => {
  const a = (teamNumber: number, series: number) => ({ name: "Regional Winners", series, teamNumber, person: null });
  assert.deepEqual(frcAwards([a(2, 2), a(1, 1)]), [{ name: "Regional Winners", award_type: 1, recipient_list: [{ team_key: "frc1", awardee: null }, { team_key: "frc2", awardee: null }] }]);
});

test("alliances list the captain first, and a backup on its own", () => {
  const [a] = frcAlliances([{ number: 1, name: "Alliance 1", captain: 5, round1: 6, round2: 7, round3: null, backup: 8, backupReplaced: 7 }]);
  assert.deepEqual([a.picks, a.backup], [["frc5", "frc6", "frc7"], { in: "frc8", out: "frc7" }]);
});

test("TBA fills in what FIRST left empty about a team", () => {
  const first = frcTeamInfo({ teamNumber: 254, nameShort: "The Cheesy Poofs", nameFull: "x", schoolName: "Bellarmine", city: "San Jose", stateProv: "California", country: "USA", website: "", rookieYear: 1999 });
  const joined = joinTeam(first, { ...first, nickname: "Old name", website: "https://team254.com" })!;
  assert.deepEqual([joined.nickname, joined.website], ["The Cheesy Poofs", "https://team254.com"]);
});
