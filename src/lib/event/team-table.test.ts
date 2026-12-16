import assert from "node:assert/strict";
import { test } from "node:test";
import { sortTeams, teamCols, teamRows, winRate } from "./team-table.ts";
import type { NEvent } from "./types.ts";

const ev = {
  rankCols: [{ key: "opr", label: "OPR", digits: 1, leader: true }],
  teams: [
    { number: 10, name: "Ten", location: "Boise, ID", rookieYear: 2001 },
    { number: 9, name: "Nine", location: "Austin, TX", rookieYear: 1999 },
    { number: 300, name: "Late", location: "", rookieYear: null },
  ],
  rankings: [
    { rank: 1, team: 10, record: "3-1-0", values: { opr: 5 } },
    { rank: 2, team: 9, record: "7-2-1", values: { opr: 8 } },
    { rank: 3, team: "9B", record: "0-0-0", values: { opr: null } },
  ],
  alliances: [{ seed: 2, name: "", teams: [9], backup: null }],
  awards: [{ name: "A", recipients: [{ team: 9, person: null }] }, { name: "B", recipients: [{ team: 9, person: null }] }],
} as unknown as NEvent;

const combined = teamCols(ev, "combined");
const rows = teamRows(ev, combined, "combined");
const order = (key: string, asc: boolean) => sortTeams(rows, combined.find((c) => c.key === key)!, asc).map((r) => r.team);

test("the combined table has every team once, ranked or not", () => {
  assert.deepEqual(rows.map((r) => r.team).sort(), [10, 300, 9, "9B"]);
  assert.deepEqual(teamRows(ev, teamCols(ev, "rankings"), "rankings").map((r) => r.team), [10, 9, "9B"]);
  assert.deepEqual(rows.find((r) => r.team === 9)?.v, { rank: 2, record: "7-2-1", opr: 8, alliance: 2, awards: 2, rookie: 1999, location: "Austin, TX" });
});

test("sorts by any column, with missing values last both ways", () => {
  assert.deepEqual(order("rank", true), [10, 9, "9B", 300]);
  assert.deepEqual(order("rank", false), ["9B", 9, 10, 300]);
  assert.deepEqual(order("opr", false), [9, 10, "9B", 300]);
  assert.deepEqual(order("opr", true), [10, 9, "9B", 300]);
  assert.deepEqual(order("location", true), [9, 10, "9B", 300]);
  assert.deepEqual(order("team", true), [9, "9B", 10, 300], "by number, not as text");
});

test("records sort by share won, not by number of wins", () => {
  assert.deepEqual(order("record", false).slice(0, 2), [10, 9]);
  assert.equal(winRate("1-1-2"), 0.5);
  assert.equal(winRate("0-0-0"), null);
});
