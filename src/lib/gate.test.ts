import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { Gate, GateClosed } from "./gate.ts";

const options = { spacingMs: 100, maxActive: 2, maxWaitMs: 1000, tripAfter: 3, breakMs: 5000 };
const settle = () => new Promise<void>((r) => setImmediate(r));

/** Runs with a fake clock; `tick` moves it and lets promises finish. */
async function timed(run: (tick: (ms: number) => Promise<void>) => Promise<void>) {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_000_000 });
  try {
    await run(async (ms) => {
      for (let t = 0; t < ms; t += 50) {
        mock.timers.tick(50);
        await settle();
      }
    });
  } finally {
    mock.timers.reset();
  }
}
function track(gate: Gate) {
  const s = { state: "waiting" };
  gate.enter().then(
    () => (s.state = "in"),
    (e) => (s.state = (e as GateClosed).reason),
  );
  return s;
}

test("spaces requests out and limits how many run at once", () =>
  timed(async (tick) => {
    const gate = new Gate(options);
    const [a, b, c] = [track(gate), track(gate), track(gate)];
    await settle();
    assert.deepEqual([a.state, b.state, c.state], ["in", "waiting", "waiting"]);
    await tick(100);
    assert.deepEqual([b.state, c.state], ["in", "waiting"]);
    await tick(300);
    assert.equal(c.state, "waiting"); // two are still running
    gate.leave(true);
    await settle();
    assert.equal(c.state, "in");
  }));

test("refuses requests that would wait too long", () =>
  timed(async (tick) => {
    const gate = new Gate(options);
    const all = Array.from({ length: 14 }, () => track(gate));
    await settle();
    assert.equal(all[13].state, "busy"); // the line is already full
    await tick(1000);
    assert.equal(all[5].state, "busy"); // the first two never finished
  }));

test("takes a break after failures in a row, then lets one try", () =>
  timed(async (tick) => {
    const gate = new Gate(options);
    for (let i = 0; i < 3; i++) {
      const t = track(gate);
      await tick(100);
      assert.equal(t.state, "in");
      gate.leave(false);
    }
    const during = track(gate);
    await settle();
    assert.equal(during.state, "down");
    await tick(5000);
    const [a, b] = [track(gate), track(gate)];
    await tick(300);
    assert.deepEqual([a.state, b.state], ["in", "waiting"]);
    gate.leave(true);
    await settle();
    assert.equal(b.state, "in");
  }));

test("a success in between resets the count, and a break sends the line away", () =>
  timed(async (tick) => {
    const gate = new Gate({ ...options, maxActive: 1 });
    for (const ok of [false, false, true, false, false]) {
      track(gate);
      await tick(100);
      gate.leave(ok);
    }
    const last = track(gate);
    await tick(100);
    const inLine = track(gate);
    assert.equal(last.state, "in");
    gate.leave(false);
    await settle();
    assert.equal(inLine.state, "down");
  }));

test("hold delays the next start", () =>
  timed(async (tick) => {
    const gate = new Gate(options);
    gate.hold(500);
    const a = track(gate);
    await tick(400);
    assert.equal(a.state, "waiting");
    await tick(150);
    assert.equal(a.state, "in");
  }));
