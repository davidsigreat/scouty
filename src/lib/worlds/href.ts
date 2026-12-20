/** The Worlds list for a program's season, in a region, opened at one event. */
export function worldsHref(program: "frc" | "ftc", season: number, region = "", event = ""): string {
  const p = new URLSearchParams({ program, season: String(season) });
  if (region) p.set("region", region);
  return `/worlds?${p}${event ? `#${event}` : ""}`;
}
