"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

function text(iso: string, full: boolean): string {
  const d = new Date(iso);
  if (full) return d.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" });
  const now = new Date();
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (sameDay(d, now)) return time;
  const near = Math.abs(d.getTime() - now.getTime()) < 6 * 86_400_000;
  return `${d.toLocaleDateString(undefined, near ? { weekday: "short" } : { month: "short", day: "numeric" })} ${time}`;
}

/**
 * A time in the visitor's own time zone: "2:40 PM", or "Sat 2:40 PM" on another day. Only the
 * browser knows the zone, so the server leaves a gap. `full` adds the date and the zone's name.
 */
export function LocalTime({ iso, full = false, className }: { iso: string; full?: boolean; className?: string }) {
  const shown = useSyncExternalStore(never, () => text(iso, full), () => null);
  return (
    <time dateTime={iso} title={shown && !full ? text(iso, true) : undefined} className={className}>
      {shown ?? " "}
    </time>
  );
}
