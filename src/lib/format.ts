export function fmt(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return n.toFixed(digits);
}

/** "+3.2", "-1.0", "0.0" */
export function signed(n: number | null | undefined, digits = 1): string {
  const s = fmt(n, digits);
  if (Number(s) === 0) return s.replace("-", "");
  return Number(s) > 0 ? `+${s}` : s;
}

/** Up to three decimals, "81.146", for showing on hover. Undefined if `shown` decimals already say it all. */
export function precise(n: number | null | undefined, shown = 1): string | undefined {
  if (n === null || n === undefined || !Number.isFinite(n)) return undefined;
  const full = Number(n.toFixed(3)) + 0;
  return full === Number(n.toFixed(shown)) ? undefined : String(full);
}

export function place(...parts: (string | null | undefined)[]): string {
  return parts.filter(Boolean).join(", ");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Jan 24" or "Jan 24 – 26, 2026" from ISO dates (YYYY-MM-DD), without timezone shifts. */
export function dateRange(start: string, end: string, withYear = true): string {
  const [sy, sm, sd] = start.slice(0, 10).split("-").map(Number);
  const [ey, em, ed] = end.slice(0, 10).split("-").map(Number);
  const s = `${MONTHS[sm - 1]} ${sd}`;
  let out = s;
  if (start.slice(0, 10) !== end.slice(0, 10)) {
    out += sm === em && sy === ey ? `–${ed}` : ` – ${MONTHS[em - 1]} ${ed}`;
  }
  return withYear ? `${out}, ${ey}` : out;
}

export function monthLabel(isoDate: string): string {
  const [y, m] = isoDate.slice(0, 10).split("-").map(Number);
  return `${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m - 1]} ${y}`;
}

export function isLive(start: string, end: string, today: string): boolean {
  return start.slice(0, 10) <= today && today <= end.slice(0, 10);
}

/** Whether its last day has passed. Reads the clock, so it's for loading data, not for pages. */
export const isOver = (end: string): boolean => end.slice(0, 10) < new Date().toISOString().slice(0, 10);

/** TBA status strings contain <b> tags. */
export const stripTags = (s: string) => s.replace(/<[^>]+>/g, "");

/** "LeagueMeet" → "League Meet" */
export const spaced = (s: string) => s.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2");
