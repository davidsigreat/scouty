import assert from "node:assert/strict";
import { test } from "node:test";
import { allianceAward, bannerTitles, cleanRecipients, ftcStudentAward } from "./awards.ts";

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

test("FTC's student award changes name with events from February 18, 2026", () => {
  assert.equal(ftcStudentAward("DeansListSemiFinalist", "2026-02-17"), "Dean's List Semi-Finalist");
  assert.equal(ftcStudentAward("DeansListSemiFinalist", "2026-02-18"), "FIRST Leadership Award Semi-Finalist");
  assert.equal(ftcStudentAward("DeansListWinner", "2026-04-29"), "FIRST Leadership Award Winner");
  assert.equal(ftcStudentAward("Winner", "2026-04-29"), null);
  assert.equal(allianceAward("FIRST Leadership Award Winner"), null);
});

test("banners are for winning and the top FRC award, at official events", () => {
  const event = (program: "frc" | "ftc", code: string, ...awards: string[]) => ({
    program,
    kind: { code, label: "", tone: "champs" as const },
    awards: awards.map((name) => ({ name, recipients: [{ team: 1, person: null }] })),
  });
  assert.deepEqual(bannerTitles(event("frc", "RG", "Regional Winners", "FIRST Impact Award", "Quality Award"), 1), ["Winner", "Impact Award"]);
  assert.deepEqual(bannerTitles(event("frc", "DC", "District Championship Finalist", "Regional Chairman's Award"), 1), ["Chairman's Award"]);
  assert.deepEqual(bannerTitles(event("frc", "CF", "FIRST Impact Award Finalist", "Dean's List Finalist"), 1), []);
  assert.deepEqual(bannerTitles(event("frc", "RG", "Regional Winners"), 2), []);
  assert.deepEqual(bannerTitles(event("frc", "OS", "Winner"), 1), []);
  assert.deepEqual(bannerTitles(event("ftc", "CH", "Winning Alliance", "Inspire Award"), 1), ["Winner"]);
  assert.deepEqual(bannerTitles(event("ftc", "QL", "Winning Alliance"), 1), []);
});
