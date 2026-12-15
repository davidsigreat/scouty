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
