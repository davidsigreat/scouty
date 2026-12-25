/** The match records of a program's season. */
export const recordsHref = (program: "frc" | "ftc", season: number): string => `/records?${new URLSearchParams({ program, season: String(season) })}`;
