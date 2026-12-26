import assert from "node:assert/strict";
import { test } from "node:test";
import { addTally, places, weekMatches, weeksOf, weekTallies, type WeekEvent } from "./weeks.ts";

test("groups events by the week they start in, and notes ones that run past it", () => {
  const e = (code: string, start: string, end = start) => ({ code, start, end });
  assert.deepEqual(weeksOf([e("B", "2026-12-12"), e("A", "2026-12-05"), e("C", "2026-12-13", "2026-12-15"), e("D", "2026-12-07")]), [
    { from: "2026-11-30", to: "2026-12-06", longer: [] },
    { from: "2026-12-07", to: "2026-12-13", longer: ["C"] },
  ]);
});

test("keeps scored matches between two full alliances", () => {
  const score = (n: number) => ({ totalPoints: n, totalPointsNp: n, autoPoints: 1, dcPoints: n - 1, swarmRp: n > 50 });
  const teams = (list: number[], off?: number) => list.map((t, i) => ({ teamNumber: t, alliance: i < list.length / 2 ? ("Red" as const) : ("Blue" as const), surrogate: false, onField: t !== off }));
  const event = (over: Partial<WeekEvent>): WeekEvent => ({ code: "X", name: "", type: "Qualifier", start: "2026-12-05", end: "2026-12-05", remote: false, teams: [], matches: [], ...over });
  const match = (id: number, list = [1, 2, 3, 4], off?: number, scored = true) => ({ id, tournamentLevel: "Quals", scores: scored ? { red: score(60), blue: score(40) } : null, teams: teams(list, off) });
  const data = {
    week: [event({ code: "B", matches: [match(2), match(1, [5, 6, 7, 8]), match(3, undefined, undefined, false), match(4, undefined, 1)] }), event({ code: "A", type: "Scrimmage", matches: [match(9)] })],
    e0: event({ code: "A", start: "2026-12-06", matches: [match(1)] }),
    e1: null,
  };
  const got = weekMatches(data, ["swarmRp"], (e) => e.type !== "Scrimmage");
  assert.deepEqual(got.map((m) => m.red), [[5, 6], [1, 2], [1, 2]]);
  assert.deepEqual(got[0].redParts, [60, 1, 59, 1]);
  assert.deepEqual(got[0].blueParts, [40, 1, 39, 0]);
});

test("adds up what teams did in a week", () => {
  const side = (n: number) => ({ totalPoints: n, totalPointsNp: n, autoPoints: 0, dcPoints: n });
  const match = (id: number, tournamentLevel: string, red: number, blue: number, surrogate = false) => ({
    id,
    tournamentLevel,
    scores: { red: side(red), blue: side(blue) },
    teams: [1, 2].map((t) => ({ teamNumber: t, alliance: t === 1 ? ("Red" as const) : ("Blue" as const), surrogate: surrogate && t === 1, onField: true })),
  });
  const opr = (n: number) => ({ totalPointsNp: n, autoPoints: 1, dcPoints: n - 1 });
  const event = (code: string, type: string, start: string, wins: number, total: number, matches: WeekEvent["matches"]): WeekEvent => ({
    code, name: "", type, start, end: start, remote: false, matches, teams: [{ teamNumber: 1, stats: { wins, losses: 0, ties: 0, opr: opr(total) } }, { teamNumber: 3, stats: null }],
  });
  const got = weekTallies(
    {
      week: [
        event("B", "Qualifier", "2026-12-06", 1, 30, [match(1, "Quals", 10, 5), match(2, "Quals", 1, 9, true), match(21001, "DoubleElim", 20, 8)]),
        event("A", "Scrimmage", "2026-12-05", 2, 40, [match(1, "Quals", 7, 7)]),
      ],
    },
    (e) => (e.type === "Scrimmage" ? "scrimmage" : "official"),
  );
  // One win from the standings, one in the playoffs, and a surrogate loss. The scrimmage is separate.
  assert.deepEqual(got[1], { w: [2, 1, 0, 2, 0, 0], o: [40, 1, 39], m: [[20, 8], [1, 9], [10, 5], [7, 7]] });
  assert.equal(got[3], undefined);
  assert.deepEqual(addTally(got[1], { w: [1, 0, 0, 0, 0, 0], o: [35, 9, 26], m: [[50, 1], [2, 3]] }), { w: [3, 1, 0, 2, 0, 0], o: [40, 9, 39], m: [[50, 1], [2, 3], [20, 8], [1, 9], [10, 5]] });
});

test("ranks values, with ties in the same place", () => {
  assert.deepEqual([...places([5, 9, 5, 1])], [[9, 1], [5, 2], [1, 4]]);
});
