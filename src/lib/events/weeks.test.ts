import assert from "node:assert/strict";
import { test } from "node:test";
import { ftcEventKind, frcEventKind } from "./kind.ts";
import { byGroup, seasonWeeks, span } from "./weeks.ts";

const frc = (type: number, start: string, week?: number) => ({ start, end: start, kind: frcEventKind(type), week });
const ftc = (type: string, start: string) => ({ start, end: start, kind: ftcEventKind(type, ""), week: undefined });

test("FRC goes by its official weeks, with the offseason at the end", () => {
  const events = [frc(100, "2026-02-21"), frc(1, "2026-02-27", 1), frc(0, "2026-03-05", 1), frc(0, "2026-03-19", 3), frc(4, "2026-05-02"), frc(99, "2026-06-20"), frc(1, "2026-06-23", 17), frc(7, "2026-03-08")];
  const { of, groups } = seasonWeeks("frc", events);
  assert.deepEqual(events.map(of), ["pre", "w01", "w01", "w03", "cmp", "off", "off", "other"]);
  assert.equal(groups.get("w01")!.label, "Week 1 · Feb 23 – Mar 8, 2026"); // the season can open a week early
  assert.equal(groups.get("w03")!.label, "Week 3 · Mar 16 – 22, 2026");
  assert.equal(groups.get("off")!.label, "Offseason · Jun 20 – 23, 2026");
  assert.deepEqual([...groups.keys()].sort(byGroup), ["pre", "w01", "w03", "cmp", "other", "off"]);
});

test("FTC's week 1 is the first with a competition that counts", () => {
  const events = [ftc("OffSeason", "2025-09-02"), ftc("Kickoff", "2025-09-06"), ftc("Scrimmage", "2025-10-18"), ftc("LeagueMeet", "2025-11-01"), ftc("Scrimmage", "2025-10-28"), ftc("Qualifier", "2026-01-03"), ftc("FIRSTChampionship", "2026-04-29"), ftc("Premier", "2026-06-12"), ftc("Kickoff", "2026-09-12")];
  const { of, groups } = seasonWeeks("ftc", events);
  assert.deepEqual(events.map(of), ["off", "pre", "pre", "w01", "w01", "w10", "cmp", "off", "off"]);
  assert.equal(groups.get("off")!.from, "2026-06-12"); // not the one before the season
  assert.equal(groups.get("w10")!.label, "Week 10 · Dec 29, 2025 – Jan 4, 2026");
});

test("weeks sort by number, and a season without any still lists its events", () => {
  assert.deepEqual(["w10", "off", "w02", "pre"].sort(byGroup), ["pre", "w02", "w10", "off"]);
  assert.equal(seasonWeeks("ftc", []).of(ftc("Kickoff", "2026-09-12")), "other");
  assert.equal(span("2026-05-02", "2026-05-02"), "May 2, 2026");
});
