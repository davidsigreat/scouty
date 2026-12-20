import assert from "node:assert/strict";
import { test } from "node:test";
import { hasAdvancement, orderRows, pointRows, statuses, type Advancement } from "./advancement.ts";
import { sortTeams } from "./team-table.ts";
import type { NEvent } from "./types";

const slot = (team: number | null, n: number, patch = {}) => ({ team, slot: n, criteria: "Points", declined: false, status: "FIRST", ...patch });
const adv = (patch: Partial<Advancement>): Advancement => ({ to: null, slots: 0, reserved: 0, line: [], points: [], ...patch });
const ev = (patch = {}) => ({ teams: [{ number: 14825, name: "Team Waffles" }], rankings: [{ team: 14825, rank: 9 }], ...patch }) as unknown as NEvent;

test("the tab shows only at FTC events that send teams on, once FIRST lists them", () => {
  const at = (code: string, basePath: string, program = "ftc") => hasAdvancement({ program, kind: { code }, basePath } as unknown as NEvent);
  assert.equal(at("CH", "/ftc/event/2026/USHICMP"), true);
  assert.equal(at("QL", "/ftc/event/2022/AUCAQ"), true);
  assert.equal(at("QL", "/ftc/event/2021/AUCAQ"), false);
  assert.equal(at("LM", "/ftc/event/2026/USMISCM2"), false);
  assert.equal(at("CH", "/frc/event/2026hiho", "frc"), false);
});

test("a championship's first spots are for Worlds and the rest for Premier Events", () => {
  const s = statuses(adv({ slots: 3, reserved: 1, line: [slot(1, 1, { status: "ALREADY_ADVANCING" }), slot(2, 2, { declined: true }), slot(3, 3), slot(4, 4)] }));
  assert.deepEqual([...s], [[1, "already"], [2, "declined"], [3, "worlds"], [4, "premier"]]);
});

test("a team moved up to Worlds later counts as Worlds, like its star", () => {
  const s = statuses(adv({ reserved: 1, worlds: [3], line: [slot(1, 1), slot(2, 2), slot(3, 3)] }));
  assert.deepEqual([...s.values()], ["worlds", "premier", "worlds"]);
});

test("teams from a qualifier just advance", () => {
  assert.deepEqual([...statuses(adv({ slots: 1, line: [slot(7, 1)] }))], [[7, "advanced"]]);
});

test("points are read in FIRST's order and keep its place for ties", () => {
  const a = adv({
    slots: 1,
    reserved: 1,
    line: [slot(14825, 1)],
    points: [
      { team: 14825, points: [99, 60, 10, 18, 11, 97.6] },
      { team: 24056, points: [53, 12, 10, 18, 13, 114.2] },
      { team: 23562, points: [53, 0, 20, 19, 14, 124.4] },
    ],
  });
  const rows = pointRows(ev(), a);
  assert.deepEqual(rows[0], { team: 14825, name: "Team Waffles", on: true, v: { rank: 1, total: 99, result: "Worlds", qualRank: 9, qual: 11, alliance: 18, playoff: 10, award: 60 } });
  assert.equal(rows[1].on, false);
  const byTotal = sortTeams([...rows].reverse(), { key: "total", label: "", kind: "number" }, false);
  assert.deepEqual(byTotal.map((r) => r.team), [14825, 24056, 23562]);
});

test("before points, each team is listed once with all its reasons", () => {
  const line = [
    slot(null, 0, { criteria: "[Optional] Qualifier Host Team", status: "NULL" }),
    slot(5, 1, { criteria: "Inspire Award Winner" }),
    slot(5, 2, { criteria: "Winning Alliance Captain", status: "ADVANCING_ABOVE" }),
    slot(6, 3, { criteria: "[Optional] Qualifier Host Team", declined: true }),
    slot(8, 4, { criteria: "Think Award Winner", status: "NOT_LISTED" }),
  ];
  assert.deepEqual(orderRows(adv({ slots: 1, line })), [
    { team: 5, status: "advanced", reasons: ["Inspire Award Winner", "Winning Alliance Captain"] },
    { team: 6, status: "declined", reasons: ["Qualifier Host Team"] },
  ]);
});
