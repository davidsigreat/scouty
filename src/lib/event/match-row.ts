import type { MatchRow } from "@/components/MatchTable";
import type { NMatch } from "./types";

/** Just what the match table shows. Everything passed to it is sent to the browser. */
export function matchRow(m: NMatch, href: string): MatchRow {
  return {
    key: m.key,
    label: m.label,
    href,
    red: m.red,
    blue: m.blue,
    redScore: m.redScore,
    blueScore: m.blueScore,
    ...(m.time && m.redScore === null && m.blueScore === null && { time: m.time }),
    ...(m.surrogates.length && { surrogates: m.surrogates }),
    ...(m.redBonus && { redBonus: m.redBonus }),
    ...(m.blueBonus && { blueBonus: m.blueBonus }),
  };
}
