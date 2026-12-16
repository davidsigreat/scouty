import type { NAward } from "./types.ts";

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

/**
 * Whether an award means the team's alliance won or was a finalist at the event. Other awards also
 * use those words: "Dean's List Finalist", "Woodie Flowers Finalist Award", "FIRST Impact Award Finalist".
 */
export function allianceAward(name: string): "winner" | "finalist" | null {
  if (/award|dean|leadership|woodie|impact|chairman|semi/i.test(name)) return null;
  if (/finalist/i.test(name)) return "finalist";
  return /winner|winning alliance/i.test(name) ? "winner" : null;
}
