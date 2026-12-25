/** The group with every team in it. */
export const ALL = "all";

/** The race to Worlds for a season, opened at one group and looking for a team. */
export function raceHref(season: number, group = ALL, team?: number): string {
  const p = new URLSearchParams({ season: String(season), group });
  if (team) p.set("team", String(team));
  return `/worlds/race?${p}`;
}
