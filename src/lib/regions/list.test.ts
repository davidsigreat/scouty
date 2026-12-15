import assert from "node:assert/strict";
import { test } from "node:test";
import { inRegion, regionBySlug, REGIONS } from "./list.ts";

test("every region has its own address", () => {
  assert.equal(new Set(REGIONS.map((r) => r.slug)).size, REGIONS.length);
  assert.ok(REGIONS.every((r) => /^[a-z0-9-]+$/.test(r.slug) && (r.frc || r.ftc)));
});

test("finds places under either name", () => {
  assert.deepEqual(regionBySlug("hawaii")!.ftc, { country: "US", state: "USHI" });
  assert.deepEqual(regionBySlug("Hawaii")!.frc, { country: "USA", state: "HI" });
  assert.equal(regionBySlug("turkiye")!.ftc!.country, "TR");
  assert.equal(regionBySlug("taiwan")!.frc!.country, "Chinese Taipei");
  assert.equal(regionBySlug("kansas")!.ftc!.state, "USMOKS");
  assert.equal(regionBySlug("nowhere"), null);
});

test("matches events by state and country", () => {
  assert.ok(inRegion(regionBySlug("new-jersey")!, "NJ ", "USA"));
  assert.ok(!inRegion(regionBySlug("new-jersey")!, "NY", "USA"));
  assert.ok(inRegion(regionBySlug("united-kingdom")!, null, "United Kingdom"));
  assert.ok(!inRegion(regionBySlug("delaware")!, "DE", "Germany"));
});
