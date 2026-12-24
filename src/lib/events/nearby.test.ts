import assert from "node:assert/strict";
import { test } from "node:test";
import { eventsBetween, windowAround } from "./nearby.ts";

test("events near a day are the ones on at some point in the window", () => {
  const [from, to] = windowAround("2026-12-24", 14);
  assert.deepEqual([from, to], ["2026-12-10", "2027-01-07"]);
  const ev = (start: string, end: string, noMatches?: true) => ({ start, end, kind: { noMatches } }) as unknown as Parameters<typeof eventsBetween>[0][number];
  const kept = [ev("2026-12-08", "2026-12-10"), ev("2026-12-24", "2026-12-24"), ev("2027-01-07T00:00:00", "2027-01-09T00:00:00")];
  assert.deepEqual(eventsBetween([ev("2026-12-08", "2026-12-09"), ...kept, ev("2027-01-08", "2027-01-08"), ev("2026-12-24", "2026-12-24", true)], from, to), kept);
});
