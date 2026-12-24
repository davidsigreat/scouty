import assert from "node:assert/strict";
import { test } from "node:test";
import vm from "node:vm";
import { movedScript, NEW_ORIGIN, OLD_ORIGINS } from "./moved.ts";

const [FIRST_ORIGIN, OLD_ORIGIN] = OLD_ORIGINS;

/** Runs the script as a browser would at this address, and returns what it did. */
function visit(href: string, saved: Record<string, string> = {}, referrer = "") {
  const url = new URL(href);
  const store = new Map(Object.entries(saved));
  const out = { sentTo: null as string | null, shown: href, store };
  vm.runInNewContext(movedScript(), {
    location: { origin: url.origin, pathname: url.pathname, search: url.search, hash: url.hash, replace: (to: string) => (out.sentTo = to) },
    history: { replaceState: (_s: null, _t: string, to: string) => (out.shown = url.origin + to) },
    document: { referrer },
    localStorage: {
      get length() {
        return store.size;
      },
      key: (i: number) => [...store.keys()][i] ?? null,
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    },
  });
  return out;
}

const STARS = "scouty:my-teams";
const move = (path: string, old: Record<string, string>, now: Record<string, string> = {}, referrer = `${OLD_ORIGIN}/`) =>
  visit(visit(OLD_ORIGIN + path, old).sentTo!, now, referrer);

test("the old address opens the same page on the new one", () => {
  assert.equal(visit(`${OLD_ORIGIN}/frc/team/254?year=2018#events`).sentTo, `${NEW_ORIGIN}/frc/team/254?year=2018#events`);
});

test("the first address goes through the second, and saved data makes both steps", () => {
  const first = visit(`${FIRST_ORIGIN}/teams?program=frc#list`, { [STARS]: '["frc:254"]' });
  assert.ok(first.sentTo!.startsWith(`${OLD_ORIGIN}/teams?program=frc#moved=`));
  const second = visit(first.sentTo!, { [STARS]: '["ftc:1"]' }, `${FIRST_ORIGIN}/`);
  // Data that already came here from the second address doesn't block what the first one still had.
  const here = visit(second.sentTo!, { [STARS]: '["ftc:1"]', "scouty:moved": "1" }, `${OLD_ORIGIN}/`);
  assert.equal(here.shown, `${NEW_ORIGIN}/teams?program=frc#list`);
  assert.equal(here.store.get(STARS), '["ftc:1","frc:254"]');
});

test("teams unstarred on the second address don't come back from the first", () => {
  const first = visit(`${FIRST_ORIGIN}/`, { [STARS]: '["frc:254"]' });
  const second = visit(first.sentTo!, { [STARS]: '["ftc:1"]', "scouty:moved": "1" }, `${FIRST_ORIGIN}/`);
  const here = visit(second.sentTo!, {}, `${OLD_ORIGIN}/`);
  assert.equal(here.store.get(STARS), '["ftc:1"]');
});

test("other addresses are left alone", () => {
  for (const at of [`${NEW_ORIGIN}/teams#top`, "http://localhost:3000/", "https://alliance-scope-abc.vercel.app/"]) {
    const v = visit(at, { [STARS]: '["frc:254"]' });
    assert.deepEqual([v.sentTo, v.shown], [null, at]);
  }
});

test("saved data arrives, and the address ends up clean", () => {
  const old = { [STARS]: '["frc:254","ftc:10016"]', "scouty:frc:cols": '["epa"]', "scouty:picks:2026casj": '{"us":["254"],"taken":[]}', other: "x" };
  const v = move("/teams?program=frc#list", old);
  assert.equal(v.shown, `${NEW_ORIGIN}/teams?program=frc#list`);
  const { other, ...ours } = old;
  assert.equal(other, "x");
  assert.deepEqual(Object.fromEntries(v.store), { ...ours, "scouty:moved": "1" });
});

test("stars join the ones already there, up to ten, and other choices there win", () => {
  const old = { [STARS]: JSON.stringify(["frc:1", ...Array.from({ length: 9 }, (_, i) => `ftc:${i + 1}`)]), "scouty:ftc:cols": '["old"]' };
  const v = move("/", old, { [STARS]: '["frc:254","frc:1"]', "scouty:ftc:cols": '["new"]' });
  const stars = JSON.parse(v.store.get(STARS)!);
  assert.deepEqual(stars.slice(0, 3), ["frc:254", "frc:1", "ftc:1"]);
  assert.equal(stars.length, 10);
  assert.equal(v.store.get("scouty:ftc:cols"), '["new"]');
});

test("data is taken only once, so unstarred teams don't come back", () => {
  const v = move("/", { [STARS]: '["frc:254"]' }, { [STARS]: "[]", "scouty:moved": "1" });
  assert.equal(v.store.get(STARS), "[]");
});

test("links from other sites can't change saved data", () => {
  for (const ref of ["", "https://example.com/", `${OLD_ORIGIN}.example.com/`]) {
    const v = move("/", { [STARS]: '["frc:254"]' }, {}, ref);
    assert.equal(v.store.size, 0);
    assert.equal(v.shown, `${NEW_ORIGIN}/`);
  }
});

test("broken data is dropped", () => {
  const v = visit(`${NEW_ORIGIN}/about#moved=%7Bnope`, {}, `${OLD_ORIGIN}/`);
  assert.deepEqual([v.shown, v.store.size], [`${NEW_ORIGIN}/about`, 0]);
});
