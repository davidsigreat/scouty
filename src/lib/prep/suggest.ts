/** Team number suggestions (no server-only, so it can be tested). */

export type Suggestion = { team: number; name: string };

export const MAX_SUGGESTIONS = 8;

/** Numbers that were never used or have been given up. */
const PLACEHOLDER = /^(n\/?a|none|test team|non[- ]?active|inactive)\b|^$/i;

/**
 * Teams whose number starts with `prefix`: the exact number first, then the strongest by `strength`
 * (teams without one come last), then the lowest number.
 */
export function suggestTeams(teams: Suggestion[], prefix: string, strength: (team: number) => number | null = () => null): Suggestion[] {
  if (!/^[1-9]\d{0,5}$/.test(prefix)) return [];
  const exact = Number(prefix);
  return teams
    .filter((t) => String(t.team).startsWith(prefix) && t.team < 1_000_000 && (t.team === exact || !PLACEHOLDER.test(t.name.trim())))
    .map((t) => ({ t, s: t.team === exact ? Infinity : (strength(t.team) ?? -Infinity) }))
    .sort((a, b) => (a.s === b.s ? a.t.team - b.t.team : b.s - a.s))
    .slice(0, MAX_SUGGESTIONS)
    .map(({ t }) => t);
}
