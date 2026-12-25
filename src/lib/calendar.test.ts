import assert from "node:assert/strict";
import { test } from "node:test";
import { googleEventLink, googleSubscribeLink, icsFile, subscribeLink } from "./calendar.ts";

const site = "https://alliancescope.app";
const event = { path: "/frc/event/2027hiho", name: "Hawaii Regional", start: "2027-03-18", end: "2027-03-21", where: "Honolulu, HI, USA" };
const now = new Date("2026-12-25T10:20:30.456Z");

test("an event's file has its days, with the end on the day after", () => {
  const lines = icsFile(site, [event], now).split("\r\n");
  for (const line of [
    "UID:frc-event-2027hiho@alliancescope.app",
    "DTSTAMP:20261225T102030Z",
    "DTSTART;VALUE=DATE:20270318",
    "DTEND;VALUE=DATE:20270322",
    "SUMMARY:Hawaii Regional",
    "LOCATION:Honolulu\\, HI\\, USA",
  ])
    assert.ok(lines.includes(line), line);
  assert.equal(lines[0], "BEGIN:VCALENDAR");
  assert.deepEqual(lines.slice(-2), ["END:VCALENDAR", ""]);
  assert.ok(!lines.some((l) => l.startsWith("X-WR-CALNAME")));
});

test("the last day can end a month or year", () => {
  assert.match(icsFile(site, [{ ...event, start: "2026-12-31", end: "2026-12-31T00:00:00Z" }], now), /DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101/);
});

test("names can't break the file, and long lines are folded by bytes", () => {
  const name = `A;B,C\\D\nEND:VEVENT ${"طرابلس".repeat(20)}`;
  const file = icsFile(site, [{ ...event, name, where: "" }], now, "FTC 1 A, B");
  const lines = file.split("\r\n");
  assert.ok(lines.every((l) => Buffer.byteLength(l) <= 75));
  assert.equal(lines.filter((l) => l === "END:VEVENT").length, 1);
  assert.ok(file.replaceAll("\r\n ", "").includes(`SUMMARY:A\\;B\\,C\\\\D\\nEND:VEVENT ${"طرابلس".repeat(20)}\r\n`));
  assert.ok(lines.includes("X-WR-CALNAME:FTC 1 A\\, B"));
  assert.ok(!file.includes("LOCATION"));
});

test("links for Google and for calendar apps", () => {
  const q = new URL(googleEventLink(site, event)).searchParams;
  assert.equal(q.get("dates"), "20270318/20270322");
  assert.equal(q.get("location"), "Honolulu, HI, USA");
  assert.equal(subscribeLink(site, "/frc/team/4270"), "webcal://alliancescope.app/calendar/frc/team/4270.ics");
  assert.equal(new URL(googleSubscribeLink(site, "/frc/team/4270")).searchParams.get("cid"), "webcal://alliancescope.app/calendar/frc/team/4270.ics");
});
