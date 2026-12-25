import assert from "node:assert/strict";
import { test } from "node:test";
import type { FrcEventInfo, WorldsGroup, WorldsSeason } from "../worlds/build.ts";
import { buildRace, gapOf, raceTeam, type PointsRow, type RaceInput, findElsewhere, isFound, raceIndex, raceTotals, type RaceBoard } from "./build.ts";
import { RULES } from "./rules.ts";

const event = (key: string, type: number, start: string, more: Partial<FrcEventInfo> = {}): FrcEventInfo => ({ key, name: key, start, end: start, where: "", state: null, country: "USA", type, district: null, ...more });
const row = (n: number | string, rank: number, points: number, events: string[], bonus = 0): PointsRow => ({ team_key: `frc${n}`, rank, point_total: points, single_event_bonus: bonus, event_points: events.map((event_key) => ({ event_key })) });
const group = (key: string, teams: [number, string, "in" | "declined"][]): WorldsGroup => ({
  key, title: `Group ${key}`, href: null, start: null, end: null, where: "", state: null, country: null, spots: null, progress: "done",
  teams: teams.map(([n, how, status]) => ({ n, name: "", state: null, country: null, how, status })),
});
const worlds = (groups: WorldsGroup[] = [], starts = "2027-04-28"): WorldsSeason => ({ groups, worlds: starts, checked: false });

const EVENTS = [event("r1", 0, "2027-03-01"), event("r2", 0, "2027-03-20"), event("r3", 0, "2027-03-21", { country: "Brazil" })];
const race = (more: Partial<RaceInput> = {}) =>
  buildRace({
    rules: { regional: 12, districts: { xx: 2 }, prequalified: [9] },
    pool: [row(1, 1, 150, ["r1"], 60), row(9, 2, 140, ["r1"]), row(2, 3, 120, ["r1"]), row(3, 4, 100, ["r1"]), row(4, 5, 90, ["r1"]), row(5, 6, 80, ["r1"]), row(6, 7, 70, ["r1"]), row("7B", 8, 60, ["r1"]), row(8, 9, 10, [])],
    districts: [],
    events: EVENTS,
    worlds: worlds([group("r1", [[1, "", "in"], [2, "", "in"], [3, "", "declined"]])]),
    upcoming: { 4: ["r2", "r3"], 5: ["r1"] },
    lookup: (n) => ({ name: `Team ${n}`, state: "HI", country: "USA" }),
    today: "2027-03-05",
    ...more,
  });

test("spots that regionals still give out don't go to the pool", () => {
  const [pool] = race();
  // 12 spots, 2 taken (9 is in the Hall of Fame), 3 left at r2 and 4 at r3.
  assert.deepEqual([pool.taken, pool.direct, pool.open, pool.line], [2, 7, 3, 70]);
  assert.deepEqual(pool.teams.map((t) => [t.n, t.status]), [[1, "in"], [9, "in"], [2, "in"], [3, "declined"], [4, "line"], [5, "line"], [6, "line"], [8, "out"]]);
});

test("the gap is to the last team above the line, and only for teams still racing", () => {
  const [pool] = race({ rules: { regional: 10, districts: {}, prequalified: [] } });
  // One spot is left for points, and 9 is next in line for it.
  assert.equal(pool.line, 140);
  assert.deepEqual(pool.teams.map((t) => gapOf(pool, t)), [null, 0, null, null, -50, -60, -70, -130]);
});

test("only a team's first two events count", () => {
  const [pool] = race();
  assert.equal(pool.teams.find((t) => t.n === 4)!.left, 1);
  // Already has points from the event it's at.
  assert.equal(pool.teams.find((t) => t.n === 5)!.left, 0);
  assert.equal(race({ upcoming: null })[0].teams[0].left, null);
});

test("before any event, and once Worlds starts, there's no line", () => {
  const [before] = race({ pool: [row(8, 1, 10, [])], worlds: worlds() });
  assert.deepEqual([before.state, before.line, before.start], ["before", null, "2027-03-01"]);
  const [over] = race({ today: "2027-04-28" });
  assert.deepEqual([over.state, over.line, over.direct], ["over", null, 0]);
  assert.ok(over.teams.every((t) => t.status !== "line"));
});

test("without announced spots there are points but no line", () => {
  const [pool] = race({ rules: null });
  assert.deepEqual([pool.state, pool.spots, pool.open, pool.line], ["on", null, null, null]);
});

test("districts have their own spots, and their championship isn't one of a team's two events", () => {
  const events = [event("d1", 1, "2027-03-01", { district: "2027xx" }), event("dc", 2, "2027-04-10", { district: "2027xx" })];
  const boards = race({ events, districts: [{ key: "2027xx", name: "FIRST Xx", rows: [row(20, 1, 200, ["d1", "dc"]), row(21, 2, 60, ["d1"]), row(22, 3, 50, ["d1"])] }], worlds: worlds([group("2027xx", [[21, "Impact Award", "in"]])]) });
  const found = raceTeam(boards, 21)!;
  assert.equal(found.board.key, "xx");
  assert.deepEqual([found.team.status, found.team.how], ["in", "Impact Award"]);
  assert.deepEqual(found.board.teams.map((t) => [t.n, t.status, t.played]), [[20, "line", 1], [21, "in", 1], [22, "out", 1]]);
  assert.equal(raceTeam(boards, 999), null);
});

test("the 2027 spots add up to what FIRST announced", () => {
  const { regional, districts, prequalified } = RULES[2027];
  assert.equal(Object.values(districts).reduce((a, b) => a + b, 0), 349);
  assert.equal(regional + 349 + prequalified.length, 600);
  assert.equal(Object.values(RULES[2026].districts).reduce((a, b) => a + b, 0), 342);
});

test("a search finds teams in the other groups, the exact number first", () => {
  const team = (n: number, name: string, group: string) => ({ n, name, group, rank: 1, points: 0, projected: 0, left: null, played: 0, status: "out" as const, how: "" });
  const index = { groups: { pool: "Regional teams", fim: "Michigan" }, lines: { pool: null, fim: null }, teams: [team(254, "The Cheesy Poofs", "pool"), team(3300, "Delta", "fim"), team(33, "Killer Bees", "fim")] };
  const find = (q: string, group = "pool") => findElsewhere(index, group, q).map((t) => t.n);
  assert.deepEqual(find("33"), [33, 3300]);
  assert.deepEqual(find(" bees "), [33]);
  assert.deepEqual(find("254"), []); // it's in the group on screen
  assert.deepEqual(find("cheesy", "fim"), [254]);
  assert.deepEqual(find(" "), []);
  assert.ok(isFound({ n: 254, name: "" }, "25") && !isFound({ n: 254, name: "" }, "54"));
});

test("the list of every team goes by place for each spot, not by points", () => {
  const board = (key: string, spots: number | null, points: number[], state: RaceBoard["state"] = "on"): RaceBoard => ({
    key, title: key, spots, taken: 1, direct: key === "pool" ? 3 : 0, open: spots === null ? null : spots - 1, line: null, state, start: key === "pool" ? "2026-03-04" : "2026-02-27", end: null,
    teams: points.map((p, i) => ({ n: (key === "pool" ? 100 : 200) + i, name: "", from: "", rank: i + 1, points: p, projected: 0, played: 1, left: null, status: "out", how: "" })),
  });
  const boards = [board("pool", 4, [90, 80, 70, 60]), board("fim", 2, [400, 300])];
  assert.deepEqual(raceIndex(boards).teams.map((t) => t.n), [100, 101, 200, 102, 103, 201]);
  // Without every group's spots, by share of the group.
  assert.deepEqual(raceIndex([board("pool", null, [90, 80, 70, 60]), board("fim", 2, [400, 300])]).teams.map((t) => t.n), [100, 101, 200, 102, 103, 201]);
  assert.deepEqual(raceTotals(boards), { spots: 6, taken: 2, direct: 3, open: 4, state: "on", start: "2026-02-27" });
  assert.equal(raceTotals([board("pool", null, [1]), boards[1]]).spots, null);
  assert.equal(raceTotals([board("pool", 4, [], "before"), boards[1]]).state, "on");
});
