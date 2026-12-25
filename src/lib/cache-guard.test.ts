import assert from "node:assert/strict";
import { test } from "node:test";
import { guardCaches, withValidRevalidate } from "./cache-guard.ts";

const now = 1_800_000_000_000;
const entry = (revalidate: number, ageSeconds: number) => ({ revalidate, timestamp: now - ageSeconds * 1000 });

test("leaves normal entries alone", () => {
  for (const r of [0, 1, 3600]) assert.equal(withValidRevalidate(entry(r, 10), now).revalidate, r);
});

test("gives an entry marked -1 a valid time that's already over", () => {
  for (const age of [5, 30, 3700, 1_000_000]) {
    const e = withValidRevalidate(entry(-1, age), now);
    assert.ok(e.revalidate >= 1 && e.revalidate <= 60);
    assert.ok(now > e.timestamp + e.revalidate * 1000);
  }
  assert.equal(withValidRevalidate(entry(-1, 0), now).revalidate, 1);
});

test("wraps the host's caches once, and does nothing without them", async () => {
  const at = Symbol.for("@next/cache-handlers");
  const globals = globalThis as Record<symbol, unknown>;
  assert.equal(guardCaches(), 0);
  class Remote {
    found = true;
    async get() {
      return this.found ? { revalidate: -1, timestamp: Date.now() - 9000 } : undefined;
    }
  }
  const remote = new Remote();
  globals[at] = { RemoteCache: remote };
  try {
    assert.equal(guardCaches(), 1);
    guardCaches();
    assert.equal((await remote.get())?.revalidate, 8);
    remote.found = false;
    assert.equal(await remote.get(), undefined);
  } finally {
    delete globals[at];
  }
});
