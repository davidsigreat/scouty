/** Reads numbers out of page addresses, where anything can be typed. */

/** A team number, or null for anything else ("1.5", "99999999999"...), which the data sources answer with errors. */
export function teamNumberIn(raw: string): number | null {
  return /^[1-9]\d{0,5}$/.test(raw) ? Number(raw) : null;
}

/** The season asked for with "?year=" or "?season=", or null if there's none or it isn't one from `first` to `last`. */
export function seasonIn(raw: string | string[] | undefined, first: number, last: number): number | null {
  const season = typeof raw === "string" && /^\d{4}$/.test(raw) ? Number(raw) : 0;
  return season >= first && season <= last ? season : null;
}
