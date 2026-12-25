import assert from "node:assert/strict";
import { test } from "node:test";
import { regionBySlug } from "../regions/list.ts";
import { frcSeason, ftcFromSlots, ftcFromSources, teamsIn, worldsIn, worldsPage, worldsRegions, worldsSpot, worldsTeams, type FtcAdvancement, type FtcAdvSlot, type WorldsSeason } from "./build.ts";

const slot = (team: number | null, n: number, more: Partial<FtcAdvSlot> = {}): FtcAdvSlot => ({ team, slot: n, criteria: "Points", declined: false, status: "FIRST", ...more });
const ftcEvent = (code: string, start: string, state: string | null = "HI") => ({ code, name: `${code} Championship`, start, end: start, where: "", state, country: "USA" });
const lookup = (n: number) => ({ name: `Team ${n}`, state: n < 100 ? "HI" : "WA", country: "USA" });

const ftc = (advancement: [string, FtcAdvancement][], attended: number[] | null = null, today = "2026-12-19") =>
  ftcFromSlots({
    season: 2026,
    allocations: [
      { code: "LATE", reserved: 3 },
      { code: "HI", reserved: 2 },
      { code: "NONE", reserved: 0 },
    ],
    events: new Map([ftcEvent("HI", "2026-12-13"), ftcEvent("LATE", "2027-02-01", "WA"), ftcEvent("NONE", "2026-12-01")].map((e) => [e.code, e])),
    advancement: new Map(advancement),
    lookup,
    attended: attended && new Set(attended),
    worlds: "2027-04-28",
    today,
  });

test("FTC: only the reserved spots are for Worlds, the rest are Premier Events", () => {
  const s = ftc([["HI", [slot(1, 1), slot(2, 2), slot(3, 3)]]]);
  assert.deepEqual(s.groups.map((g) => [g.key, g.progress, g.teams.map((t) => [t.n, t.how, t.status])]), [
    ["HI", "done", [[1, "#1", "in"], [2, "#2", "in"]]],
    ["LATE", "open", []],
  ]);
  assert.equal(teamsIn(s.groups), 2);
});

test("FTC: a declined or empty spot goes to the next team", () => {
  const s = ftc([["HI", [slot(1, 1, { declined: true }), slot(null, 2), slot(2, 3, { status: "ALREADY_ADVANCING" }), slot(3, 4), slot(4, 5), slot(5, 6)]]]);
  assert.deepEqual(s.groups[0].teams.map((t) => [t.n, t.status]), [[1, "declined"], [3, "in"], [4, "in"]]);
  assert.equal(worldsSpot(s, 1), null);
  assert.deepEqual(worldsTeams(s), [3, 4]);
  assert.equal(worldsSpot(s, 4)?.group.key, "HI");
});

test("FTC: an event that's over without a list is waiting, and one that failed says so", () => {
  assert.equal(ftc([["HI", null]]).groups[0].progress, "pending");
  assert.equal(ftc([["HI", []]]).groups[0].progress, "pending");
  assert.equal(ftc([["HI", "error"]]).groups[0].progress, "error");
});

test("FTC: the team list at Worlds settles who went", () => {
  const s = ftc([["HI", [slot(1, 1), slot(2, 2), slot(3, 3), slot(4, 4)]]], [1, 3, 99]);
  assert.deepEqual(s.groups.find((g) => g.key === "HI")!.teams.map((t) => [t.n, t.status]), [[1, "in"], [2, "absent"], [3, "in"]]);
  assert.deepEqual(s.groups.find((g) => g.key === "other")!.teams.map((t) => t.n), [99]);
  assert.equal(teamsIn(s.groups), 3);
});

test("FTC before 2025: teams come with their event and how they advanced", () => {
  const s = ftcFromSources({
    season: 2024,
    sources: [
      { from: "HI", slots: [slot(1, 1, { criteria: "Inspire Award Winner" }), slot(2, 2, { declined: true })] },
      { from: null, slots: [slot(3, 1)] },
      { from: null, slots: [slot(4, 1)] },
      { from: "EMPTY", slots: [] },
    ],
    events: new Map([["HI", ftcEvent("HI", "2024-12-13")]]),
    lookup,
    worlds: null,
  });
  assert.deepEqual(s.groups.map((g) => [g.key, g.teams.map((t) => t.n)]), [["HI", [1, 2]], ["other", [3, 4]]]);
  assert.equal(s.groups[0].teams[0].how, "Inspire Award Winner");
});

const frcEvent = (key: string, type: number, start: string, district: string | null = null) => ({ key, name: key, start, end: start, where: "", state: "HI", country: "USA", type, district });

test("FRC: regional, pool, early and district teams, each counted once", () => {
  const s = frcSeason({
    regional: {
      frc1: { cmp: true, cmp_status: "EventQualified", qualifying_event: "2026hiho", qualifying_award_name: "Regional Winner" },
      frc2: { cmp: true, cmp_status: "PoolQualified", qualifying_pool_week: 3 },
      frc3: { cmp: true, cmp_status: "PreQualified" },
      frc4: { cmp: false, cmp_status: "NotInvited" },
      frc5: { cmp: false, cmp_status: "Declined", qualifying_event: "2026hiho" },
      frc6: { cmp: true, cmp_status: "EventQualified", qualifying_event: "2026hiho" },
    },
    districts: [
      {
        key: "2026ne",
        name: "New England",
        // Some districts list how teams qualified without flagging the teams.
        advancement: { teams: {}, cutoffs: { cmp_declines: ["frc8"], cmp_qualification: { frc6: "late_regional_winner", frc7: "dcmp_winner", frc8: "district_points", frc9: "something_new" } } },
      },
      { key: "2026ca", name: "California District", advancement: { teams: { frc10: { cmp: true }, frc11: { cmp: false } }, cutoffs: null } },
      { key: "2026xx", name: "Nobody", advancement: null },
    ],
    events: [frcEvent("2026hiho", 0, "2026-03-25"), frcEvent("2026necmp", 2, "2026-04-18", "2026ne"), frcEvent("2026cas", 2, "2026-04-09", "2026ca"), frcEvent("2026can", 2, "2026-04-08", "2026ca")],
    lookup,
    worlds: "2026-04-29",
  });
  assert.deepEqual(s.groups.map((g) => [g.key, g.title, g.teams.map((t) => [t.n, t.how, t.status])]), [
    ["2026hiho", "2026hiho", [[1, "Regional Winner", "in"], [5, "", "declined"]]],
    ["2026ca", "California District", [[10, "", "in"]]],
    ["2026ne", "New England District", [[6, "Regional winner", "in"], [7, "District champion", "in"], [9, "something new", "in"], [8, "District points", "declined"]]],
    ["pre", "Qualified before the season", [[3, "", "in"]]],
    ["pool-3", "Regional pool, week 3", [[2, "", "in"]]],
  ]);
  // A district with two championships has no single page to link to.
  assert.deepEqual(s.groups.map((g) => g.href), ["/frc/event/2026hiho", null, "/frc/event/2026necmp", null, null]);
});

test("a region keeps its own teams and open spots", () => {
  const s = ftc([["HI", [slot(1, 1), slot(200, 2)]]]);
  const hi = worldsIn(s, regionBySlug("hawaii"));
  assert.deepEqual(hi.groups.map((g) => [g.key, g.spots, g.teams.map((t) => t.n)]), [["HI", null, [1]]]);
  const wa = worldsIn(s, regionBySlug("washington"));
  assert.deepEqual(wa.groups.map((g) => [g.key, g.spots, g.teams.map((t) => t.n)]), [["HI", null, [200]], ["LATE", 3, []]]);
  // Team 200 is from Washington but won its spot in Hawaii.
  assert.deepEqual([hi, wa].map((x) => x.groups.map((g) => g.away)), [[undefined], [true, undefined]]);
  assert.equal(worldsIn(s, null), s);
  assert.deepEqual(worldsRegions(s), [
    { value: "hawaii", label: "Hawaii", count: 1 },
    { value: "usa", label: "USA", count: 2 },
    { value: "washington", label: "Washington", count: 1 },
  ]);
});

test("the list loads in pages: earned first (latest on top), then open", () => {
  const group = (key: string, start: string | null, progress: "done" | "open", teams: number) => ({
    ...{ key, title: key, href: null, start, end: start, where: "", state: null, country: null, spots: 1, progress },
    teams: Array.from({ length: teams }, (_, i) => ({ n: i, name: "", state: null, country: null, how: "", status: "in" as const })),
  });
  const s: WorldsSeason = {
    groups: [group("a", "2026-12-01", "done", 30), group("b", "2026-12-08", "done", 30), group("c", "2027-01-01", "open", 0), group("pool", null, "done", 50)],
    worlds: "2027-04-28",
    checked: false,
  };
  const keys = (offset: number, through = "", today = "2026-12-19") => {
    const p = worldsPage(s, today, offset, through);
    return [p.groups.map((g) => g.key), p.next];
  };
  assert.deepEqual(keys(0), [["b", "a"], 2]);
  assert.deepEqual(keys(2), [["pool"], 3]);
  assert.deepEqual(keys(3), [["c"], null]);
  assert.deepEqual(keys(4), [[], null]);
  assert.deepEqual(keys(2, "c"), [["pool", "c"], null]);
  assert.deepEqual(keys(0, "nope"), [["b", "a"], 2]);
  // On a region's list, spots won elsewhere come after its own.
  s.groups.find((g) => g.key === "b")!.away = true;
  assert.deepEqual(keys(0, "c"), [["a", "pool", "b", "c"], null]);
  delete s.groups.find((g) => g.key === "b")!.away;
  // Once Worlds has begun, in the order they were won.
  assert.deepEqual(keys(0, "", "2027-04-28"), [["a", "b"], 2]);
});
