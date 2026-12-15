import type { NAward } from "./types";

/** Drop entries with nothing left to show, and repeats of a team (e.g. two students from one team). */
export function cleanRecipients(list: NAward["recipients"]): NAward["recipients"] {
  const seen = new Set<string>();
  return list.filter((r) => {
    const key = `${r.team}|${r.person}`;
    if ((r.team === null && !r.person) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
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
