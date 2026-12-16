import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanRecipients } from "./awards.ts";

test("students from one team are counted together, without names", () => {
  const list = [
    { team: 254, person: null, students: 1 },
    { team: 971, person: null, students: 1 },
    { team: 254, person: null, students: 1 },
    { team: null, person: null, students: 1 },
  ];
  assert.deepEqual(cleanRecipients(list), [
    { team: 254, person: null, students: 2 },
    { team: 971, person: null, students: 1 },
  ]);
  assert.equal(list[0].students, 1, "leaves its input alone");
});

test("other awards keep one entry per team and person", () => {
  const team = { team: 1, person: null };
  assert.deepEqual(cleanRecipients([team, team, { team: null, person: "Pat" }]), [team, { team: null, person: "Pat" }]);
});
