import assert from "node:assert/strict";
import { test } from "node:test";
import { byWeek, defaultEventSeason, schoolYearOf, eventQueryString, filterOptions, frcEventSeason, monthLabel, matches, parseEventFilters, regionsOf, type IndexedEvent } from "./filters.ts";
import { ftcEventKind, frcEventKind } from "./kind.ts";

const parse = (qs: string) => {
  const p = new URLSearchParams(qs);
  return parseEventFilters((k) => p.get(k));
};
const ev = (p: Partial<IndexedEvent>): IndexedEvent => ({
  program: "frc", href: "", code: "x", name: "Event", start: "2027-03-04", end: "2027-03-07", where: "", kind: frcEventKind(0), remote: false, regions: [], ...p,
});
const hawaii = ev({ name: "Hawaii Regional", regions: regionsOf("HI", "USA") });
const meet = ev({ program: "ftc", name: "Meet 1", kind: ftcEventKind("LeagueMeet", ""), start: "2026-12-13", end: "2026-12-13", regions: regionsOf("HI", "USA") });
const pnw = ev({ name: "Glacier Peak", kind: frcEventKind(1), regions: regionsOf("WA", "USA") });
const TODAY = "2026-12-13";

test("filters survive the address bar", () => {
  const qs = "program=frc&season=2026&type=RG&region=hawaii&status=past&q=isle+1";
  assert.equal(eventQueryString(parse(qs)), qs);
  assert.equal(eventQueryString(parse("program=x&season=abc&type=%3Cb%3E&status=soon")), "");
  assert.equal(parse("program=frc&year=2026").season, 2025); // an address from before the lists were combined
});

test("FRC and FTC lists go by week unless asked not to, and both together by month", () => {
  assert.deepEqual(["", "program=frc", "program=ftc&by=month"].map((q) => byWeek(parse(q))), [false, true, false]);
  assert.equal(eventQueryString(parse("program=ftc&by=month")), "program=ftc&by=month");
  assert.equal(eventQueryString(parse("by=month")), "");
  assert.equal(monthLabel("2026-03"), "March 2026");
});

test("an FRC year, offseason included, is one season", () => {
  assert.equal(frcEventSeason(2026), 2025);
  // Fall 2026: FTC is in 2026–27, FRC is still in the 2025–26 offseason.
  assert.equal(defaultEventSeason("frc", { frc: 2026, ftc: 2026 }), 2025);
  assert.equal(defaultEventSeason("ftc", { frc: 2026, ftc: 2026 }), 2026);
  assert.equal(defaultEventSeason("", { frc: 2026, ftc: 2026 }), 2026);
  // From January both are in 2026–27.
  assert.equal(defaultEventSeason("frc", { frc: 2027, ftc: 2026 }), 2026);
});

test("next to FTC, FRC events go by date", () => {
  assert.equal(schoolYearOf("2026-03-19"), 2025);
  assert.equal(schoolYearOf("2026-08-31"), 2025);
  assert.equal(schoolYearOf("2026-09-01"), 2026); // a fall offseason event shows with that fall's FTC events
});

test("filters combine", () => {
  const names = (qs: string) => [hawaii, meet, pnw].filter((e) => matches(e, parse(qs), TODAY)).map((e) => e.name);
  assert.deepEqual(names(""), ["Hawaii Regional", "Meet 1", "Glacier Peak"]);
  assert.deepEqual(names("region=hawaii"), ["Hawaii Regional", "Meet 1"]);
  assert.deepEqual(names("region=hawaii&program=ftc"), ["Meet 1"]);
  assert.deepEqual(names("status=live"), ["Meet 1"]);
  assert.deepEqual(names("status=upcoming&region=washington"), ["Glacier Peak"]);
  assert.deepEqual(names("q=washington"), ["Glacier Peak"]);
});

test("choices are counted with the other filters on", () => {
  const o = filterOptions([hawaii, meet, pnw], parse("region=hawaii"), TODAY);
  assert.deepEqual(o.countries.map((r) => [r.value, r.count]), [["usa", 3]]);
  assert.deepEqual(o.states.map((r) => [r.value, r.count]), [["hawaii", 2], ["washington", 1]]);
  // States show up once their country is chosen.
  assert.equal(filterOptions([hawaii, meet, pnw], parse("region=usa"), TODAY).states.length, 2);
  assert.equal(filterOptions([hawaii, meet, pnw], parse(""), TODAY).states.length, 0);
  assert.deepEqual(o.types.map((t) => t.value), ["LM", "RG"]);
  // The region in use stays listed with nothing in it.
  const none = filterOptions([hawaii, pnw], parse("region=hawaii&type=DE"), TODAY);
  assert.deepEqual(none.states.map((r) => [r.value, r.count]), [["hawaii", 0], ["washington", 1]]);
});

test("different types in FRC and FTC don't share a code", () => {
  assert.notEqual(ftcEventKind("DemoExhibition", "").code, frcEventKind(1).code);
});

test("places without a region page can still be filtered", () => {
  assert.deepEqual(regionsOf(null, "Estonia"), [{ value: "estonia", label: "Estonia" }]);
  assert.deepEqual(regionsOf(null, null), []);
});

test("a whole country includes all of its states and anything else in it", () => {
  const slugs = (state: string | null, country: string) => regionsOf(state, country).map((r) => r.value);
  assert.deepEqual(slugs("HI", "USA"), ["usa", "hawaii"]);
  assert.deepEqual(slugs("Illinois", "United States"), ["usa", "illinois"]);
  assert.deepEqual(slugs("PR", "USA"), ["usa"]);
  assert.deepEqual(slugs("ON", "Canada"), ["canada", "ontario"]);
  assert.deepEqual(slugs(null, "Brazil"), ["brazil"]);
  assert.deepEqual(slugs("GA", "USA"), ["usa", "georgia"]);
  assert.deepEqual(slugs(null, "Georgia"), ["georgia-country"]);
});
