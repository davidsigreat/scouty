import type { NAward, NEvent } from "./types.ts";

/** Drop entries with nothing left to show, and repeats of a team. Students from one team are added up. */
export function cleanRecipients(list: NAward["recipients"]): NAward["recipients"] {
  const seen = new Map<string, NAward["recipients"][number]>();
  for (const r of list) {
    if (r.team === null && !r.person) continue;
    const key = `${r.team}|${r.person}`;
    const same = seen.get(key);
    if (!same) seen.set(key, { ...r });
    else if (r.students) same.students = (same.students ?? 0) + r.students;
  }
  return [...seen.values()];
}

/** Events starting from this day give the FIRST Leadership Award, called the Dean's List Award before. */
const LEADERSHIP_FROM = "2026-02-18";

/** The name of FTC's student award at an event starting on `start`, or null for other awards. FTCScout always calls it Dean's List. */
export function ftcStudentAward(type: string, start: string): string | null {
  const level = /^DeansList(Winner|Finalist|SemiFinalist)$/.exec(type)?.[1].replace("SemiF", "Semi-F");
  if (!level) return null;
  return `${start >= LEADERSHIP_FROM ? "FIRST Leadership Award" : "Dean's List"} ${level}`;
}

/**
 * Whether an award means the team's alliance won or was a finalist at the event. Other awards also
 * use those words: "Dean's List Finalist", "Woodie Flowers Finalist Award", "FIRST Impact Award Finalist".
 */
export function allianceAward(name: string): "winner" | "finalist" | null {
  if (/award|dean|leadership|woodie|impact|chairman|semi/i.test(name)) return null;
  if (/finalist/i.test(name)) return "finalist";
  return /winner|winning alliance/i.test(name) ? "winner" : null;
}

/**
 * What a team gets a banner for at an event. FRC: winning it, or its top award (Impact, once called
 * Chairman's), at any official event. FTC: winning a championship, Premier Event or Worlds.
 */
export function bannerTitles(ev: Pick<NEvent, "program" | "kind" | "awards">, team: number): string[] {
  const { code } = ev.kind;
  if (ev.program === "frc" ? ["OS", "PS"].includes(code) : !["CH", "WC", "PR"].includes(code)) return [];
  const titles = ev.awards
    .filter((a) => a.recipients.some((r) => r.team === team))
    .flatMap((a) => {
      if (allianceAward(a.name) === "winner") return ["Winner"];
      if (ev.program === "ftc" || /finalist/i.test(a.name)) return [];
      if (/impact award/i.test(a.name)) return ["Impact Award"];
      return /chairman.?s award/i.test(a.name) ? ["Chairman's Award"] : [];
    });
  return [...new Set(titles)];
}
