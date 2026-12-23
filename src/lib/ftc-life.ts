/**
 * How long to keep saved FTC and FRC data, in seconds. Each save is a Vercel Runtime Cache write, and
 * crawlers visit every old event, so data that can't change anymore is kept as long as possible.
 * After `revalidate`, a visitor still gets the saved
 * copy right away while a new one loads (and keeps getting it if FTCScout is down). After `expire`,
 * the next visitor has to wait for FTCScout.
 */
export type Life = { stale: number; revalidate: number; expire: number };

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Scores may be changing: refresh every minute, and never show a copy older than an hour. */
export const LIVE_LIFE: Life = { stale: 5 * MINUTE, revalidate: MINUTE, expire: HOUR };
/** Between events. */
const QUIET: Life = { stale: 5 * MINUTE, revalidate: HOUR, expire: 3 * DAY };
/** An event is over but its scores aren't in: FTC scores can take days to appear. */
const WAITING: Life = { stale: 5 * MINUTE, revalidate: 10 * MINUTE, expire: 6 * HOUR };
/** Over, though a late correction or video is still possible. */
const DONE: Life = { stale: 5 * MINUTE, revalidate: DAY, expire: 30 * DAY };
/** Over for months. */
const ARCHIVED: Life = { stale: 5 * MINUTE, revalidate: 14 * DAY, expire: 60 * DAY };

/** Lists that cover a whole season, where no single event decides how fresh they must be. */
export const LIST_LIFE = QUIET;

/** Days around an event when its data can change: time zones before it, late results and awards after it. */
const BEFORE = 1;
const AFTER = 3;
/** Days to keep looking for late scores after that. */
const WAIT = 21;
/** Days after an event when nothing about it changes anymore. */
const SETTLED = 60;

const day = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);

/**
 * Picks the life of data that depends on these events. `done` means nothing new can be added to
 * them, such as a past season. A copy saved before an event always expires by the time it starts.
 */
export function ftcLife(events: { start: string; end: string; noResults?: boolean }[], done: boolean, now: number): Life {
  let untilNext = Infinity;
  let waiting = false;
  let settled = true;
  for (const e of events) {
    const opens = day(e.start) - BEFORE * DAY * 1000;
    const closes = day(e.end) + AFTER * DAY * 1000;
    // Missing or odd dates: assume it could be happening now.
    if (Number.isNaN(opens) || Number.isNaN(closes)) return LIVE_LIFE;
    if (now >= opens && now < closes) return LIVE_LIFE;
    if (e.noResults && now >= closes && now < closes + WAIT * DAY * 1000) waiting = true;
    if (now < closes + SETTLED * DAY * 1000) settled = false;
    if (now < opens) untilNext = Math.min(untilNext, Math.floor((opens - now) / 1000));
  }
  const base = waiting ? WAITING : done ? (settled ? ARCHIVED : DONE) : QUIET;
  if (untilNext === Infinity) return base;
  if (untilNext <= 2 * HOUR) return LIVE_LIFE;
  const next = waiting ? WAITING : QUIET;
  return { ...next, expire: Math.min(next.expire, untilNext) };
}

/** Whether an event ended so long ago that nothing about it changes anymore. */
export const isSettled = (end: string, now: number): boolean => now >= day(end) + (AFTER + SETTLED) * DAY * 1000;

/** The life of one event's data. `scored`: it has results. Without any after `SETTLED` days, none are coming. */
export function eventLife(event: { start: string; end: string }, scored: boolean, now: number): Life {
  return ftcLife([{ ...event, noResults: !scored }], scored || isSettled(event.end, now), now);
}

/** Days after an event when its pages still get enough visits to be worth saving. */
const POPULAR = 60;

/**
 * Whether to save an event's finished pages, which spares rendering them on each visit. Each save
 * counts toward Vercel's ISR write limit (about 20 to 45 units a page), so this leaves out events
 * that still change every few minutes, and old ones that mostly get a single visit from a crawler.
 */
export function savesPages(end: string, now: number): boolean {
  const days = (now - day(end)) / (DAY * 1000);
  return days >= AFTER && days < POPULAR;
}

/** The life of a whole season's data: a past season doesn't change. */
export const seasonLife = (past: boolean): Life => ftcLife([], past, 0);

/** The life of an event's match data when only the match times (Unix seconds) are known. */
export function matchesLife(times: (number | null | undefined)[], scored: boolean, pastSeason: boolean, now: number): Life {
  const known = times.filter((t): t is number => typeof t === "number" && t > 0);
  // Early seasons have no times. This season, no schedule yet means one could appear any minute.
  if (!known.length) return pastSeason ? seasonLife(true) : LIVE_LIFE;
  const iso = (t: number) => new Date(t * 1000).toISOString();
  return eventLife({ start: iso(Math.min(...known)), end: iso(Math.max(...known)) }, scored, now);
}
