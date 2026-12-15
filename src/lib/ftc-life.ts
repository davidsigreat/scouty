/**
 * How long to keep saved FTC data, in seconds. After `revalidate`, a visitor still gets the saved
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
/** Over for good. */
const DONE: Life = { stale: 5 * MINUTE, revalidate: DAY, expire: 30 * DAY };

/** Lists that cover a whole season, where no single event decides how fresh they must be. */
export const LIST_LIFE = QUIET;

/** Days around an event when its data can change: time zones before it, late results and awards after it. */
const BEFORE = 1;
const AFTER = 3;
/** Days to keep looking for late scores after that. */
const WAIT = 21;

const day = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);

/**
 * Picks the life of data that depends on these events. `done` means nothing new can be added to
 * them, such as a past season. A copy saved before an event always expires by the time it starts.
 */
export function ftcLife(events: { start: string; end: string; noResults?: boolean }[], done: boolean, now: number): Life {
  let untilNext = Infinity;
  let waiting = false;
  for (const e of events) {
    const opens = day(e.start) - BEFORE * DAY * 1000;
    const closes = day(e.end) + AFTER * DAY * 1000;
    // Missing or odd dates: assume it could be happening now.
    if (Number.isNaN(opens) || Number.isNaN(closes)) return LIVE_LIFE;
    if (now >= opens && now < closes) return LIVE_LIFE;
    if (e.noResults && now >= closes && now < closes + WAIT * DAY * 1000) waiting = true;
    if (now < opens) untilNext = Math.min(untilNext, Math.floor((opens - now) / 1000));
  }
  const base = waiting ? WAITING : done ? DONE : QUIET;
  if (untilNext === Infinity) return base;
  if (untilNext <= 2 * HOUR) return LIVE_LIFE;
  const next = waiting ? WAITING : QUIET;
  return { ...next, expire: Math.min(next.expire, untilNext) };
}
