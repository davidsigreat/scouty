import assert from "node:assert/strict";
import { test } from "node:test";
import { eventLife, ftcLife, isSettled, matchesLife, savesPages, seasonLife } from "./ftc-life.ts";

const HOUR = 3600;
const DAY = 24 * HOUR;
const event = { start: "2026-12-12", end: "2026-12-13" };
const at = (iso: string) => Date.parse(iso);

test("stays fresh from the day before an event until its late results are in", () => {
  for (const t of ["2026-12-11T00:00:00Z", "2026-12-12T18:00:00Z", "2026-12-14T09:00:00Z", "2026-12-15T23:59:00Z"]) {
    const life = ftcLife([event], true, at(t));
    assert.equal(life.revalidate, 60, t);
    assert.equal(life.expire, HOUR, t);
  }
});

test("keeps a finished event for weeks", () => {
  assert.equal(ftcLife([event], true, at("2026-12-16T00:00:00Z")).expire, 30 * DAY);
});

test("keeps a team between events for days, not weeks, because events can be added", () => {
  assert.equal(ftcLife([event], false, at("2026-12-20T00:00:00Z")).expire, 3 * DAY);
  assert.equal(ftcLife([], false, at("2026-12-20T00:00:00Z")).expire, 3 * DAY);
});

test("a copy saved before an event never lasts into it", () => {
  const opens = at("2026-12-11T00:00:00Z");
  for (let h = 1; h <= 24 * 10; h++) {
    const life = ftcLife([event], true, opens - h * HOUR * 1000);
    assert.ok(life.expire <= Math.max(h, 1) * HOUR, `${h} h before`);
    assert.ok(life.expire > life.revalidate, "Next.js requires expire > revalidate");
  }
});

test("one live event among finished ones keeps the whole team fresh", () => {
  const old = { start: "2026-11-01", end: "2026-11-01" };
  assert.equal(ftcLife([old, event], false, at("2026-12-12T12:00:00Z")).revalidate, 60);
});

test("treats missing dates as live", () => {
  assert.equal(ftcLife([{ start: "", end: "" }], true, at("2026-12-20T00:00:00Z")).revalidate, 60);
});

test("keeps checking for late scores for weeks, then settles", () => {
  const late = { ...event, noResults: true };
  for (const t of ["2026-12-16T00:00:00Z", "2027-01-05T00:00:00Z"]) assert.equal(ftcLife([late], false, at(t)).expire, 6 * HOUR, t);
  assert.equal(ftcLife([late], false, at("2027-01-07T00:00:00Z")).expire, 3 * DAY);
  // Still fresh on the day, and never past the next event.
  assert.equal(ftcLife([late], false, at("2026-12-13T12:00:00Z")).revalidate, 60);
  const next = { start: "2026-12-18", end: "2026-12-18", noResults: true };
  assert.ok(ftcLife([late, next], false, at("2026-12-16T20:00:00Z")).expire <= 4 * HOUR);
});

test("keeps an event for longest once it's been over for months", () => {
  assert.equal(eventLife(event, true, at("2026-12-20T00:00:00Z")).expire, 30 * DAY);
  assert.equal(eventLife(event, true, at("2027-03-20T00:00:00Z")).expire, 60 * DAY);
  // No results by then means none are coming.
  assert.equal(eventLife(event, false, at("2026-12-20T00:00:00Z")).expire, 6 * HOUR);
  assert.equal(eventLife(event, false, at("2027-03-20T00:00:00Z")).expire, 60 * DAY);
  assert.equal(eventLife(event, true, at("2026-12-12T18:00:00Z")).revalidate, 60);
});

test("a past season is kept for longest, the current one refreshes hourly", () => {
  assert.equal(seasonLife(true).expire, 60 * DAY);
  assert.equal(seasonLife(false).revalidate, HOUR);
});

test("match data follows the match times", () => {
  const times = [at("2026-12-12T15:00:00Z") / 1000, null, at("2026-12-13T20:00:00Z") / 1000];
  assert.equal(matchesLife(times, true, false, at("2026-12-12T16:00:00Z")).revalidate, 60);
  assert.equal(matchesLife(times, true, false, at("2027-06-01T00:00:00Z")).expire, 60 * DAY);
  assert.equal(matchesLife([null], true, true, at("2026-12-12T16:00:00Z")).expire, 60 * DAY);
  assert.equal(matchesLife([], false, false, at("2026-12-12T16:00:00Z")).revalidate, 60);
});

test("an event is settled once late results can't come anymore", () => {
  assert.equal(isSettled(event.end, at("2026-12-20T00:00:00Z")), false);
  assert.equal(isSettled(event.end, at("2027-06-01T00:00:00Z")), true);
  assert.equal(isSettled("", at("2027-06-01T00:00:00Z")), false, "missing date");
});

test("saves pages of events that ended lately, once results settle", () => {
  assert.equal(savesPages(event.end, at("2026-12-01T00:00:00Z")), false, "upcoming");
  assert.equal(savesPages(event.end, at("2026-12-13T12:00:00Z")), false, "live");
  assert.equal(savesPages(event.end, at("2026-12-15T23:59:00Z")), false, "late results");
  assert.equal(savesPages(event.end, at("2026-12-16T00:00:00Z")), true, "over");
  assert.equal(savesPages(event.end, at("2027-02-10T00:00:00Z")), true, "two months on");
  assert.equal(savesPages(event.end, at("2027-02-12T00:00:00Z")), false, "old");
  assert.equal(savesPages("", at("2026-12-20T00:00:00Z")), false, "missing date");
});
