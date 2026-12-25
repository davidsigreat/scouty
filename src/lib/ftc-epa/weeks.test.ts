import assert from "node:assert/strict";
import { test } from "node:test";
import { weekMatches, weeksOf, type WeekEvent } from "./weeks.ts";

test("groups events by the week they start in, and notes ones that run past it", () => {
  const e = (code: string, start: string, end = start) => ({ code, start, end });
  assert.deepEqual(weeksOf([e("B", "2026-12-12"), e("A", "2026-12-05"), e("C", "2026-12-13", "2026-12-15"), e("D", "2026-12-07")]), [
    { from: "2026-11-30", to: "2026-12-06", longer: [] },
    { from: "2026-12-07", to: "2026-12-13", longer: ["C"] },
  ]);
});

test("keeps scored matches between two full alliances", () => {
  const score = (n: number) => ({ totalPointsNp: n, autoPoints: 1, dcPoints: n - 1, swarmRp: n > 50 });
  const teams = (list: number[], off?: number) => list.map((t, i) => ({ teamNumber: t, alliance: i < list.length / 2 ? ("Red" as const) : ("Blue" as const), onField: t !== off }));
  const event = (over: Partial<WeekEvent>): WeekEvent => ({ code: "X", name: "", type: "Qualifier", start: "2026-12-05", end: "2026-12-05", remote: false, matches: [], ...over });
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
