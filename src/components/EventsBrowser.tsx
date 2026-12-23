"use client";

import Link from "@/components/Link";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { EventTypeBadge } from "@/components/EventTypeBadge";
import { ProgramBadge } from "@/components/ProgramBadge";
import { eventQueryString, type EventFilters } from "@/lib/events/filters";
import type { EventPage, EventRow, MonthInfo } from "@/lib/events/list";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const short = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;
const monthName = (key: string) =>
  `${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;

type Ctx = { f: EventFilters; today: string };

/**
 * The events the filters leave, grouped by month. Months start collapsed except the current one; a
 * month's events are fetched when it opens, 30 at a time, with more loading as you scroll. Searches
 * and short lists (`flat`) show every match instead. Remount it (key) when the filters change.
 */
export function EventsBrowser({
  f,
  today,
  total,
  months,
  openMonth,
  openPage,
  flat,
}: Ctx & {
  total: number;
  months: MonthInfo[];
  /** Month expanded on load, with its first page already rendered. */
  openMonth: string | null;
  openPage: EventPage | null;
  flat: EventPage | null;
}) {
  const ctx = { f, today };
  const [open, setOpen] = useState<Set<string>>(() => new Set(openMonth ? [openMonth] : []));
  const allOpen = months.every((m) => open.has(m.key));
  const toggle = (key: string) =>
    setOpen((cur) => {
      const next = new Set(cur);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  if (total === 0) return <p className="text-sm text-neutral-500">No events match these filters.</p>;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-neutral-500">
          {total.toLocaleString("en-US")} {total === 1 ? "event" : "events"}
        </span>
        {months.length > 1 && (
          <button onClick={() => setOpen(allOpen ? new Set() : new Set(months.map((m) => m.key)))} className="text-sky-300 hover:underline">
            {allOpen ? "Collapse all" : "Expand all"}
          </button>
        )}
      </div>
      {flat ? (
        <FlatList ctx={ctx} initial={flat} />
      ) : (
        months.map((m) => (
          <MonthSection key={m.key} ctx={ctx} month={m} open={open.has(m.key)} onToggle={() => toggle(m.key)} initial={m.key === openMonth ? openPage : null} />
        ))
      )}
    </div>
  );
}

/** Pages of events from /api/events, loading the next one when `sentinel` scrolls near view. */
function usePagedEvents(ctx: Ctx, month: string, initial: EventPage | null, enabled: boolean) {
  const [rows, setRows] = useState<EventRow[]>(initial?.rows ?? []);
  const [next, setNext] = useState<number | null>(initial ? initial.next : 0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const qs = eventQueryString(ctx.f, { month });

  const load = useCallback(async () => {
    if (busy.current || next === null) return;
    busy.current = true;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/events?${qs}&offset=${next}`);
      const page = (await res.json()) as EventPage & { error?: string };
      if (!res.ok) throw new Error(page.error ?? `HTTP ${res.status}`);
      setRows((cur) => [...cur, ...page.rows]);
      setNext(page.next);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, [qs, next]);

  useEffect(() => {
    const el = sentinel.current;
    if (!enabled || !el || next === null || error) return;
    const io = new IntersectionObserver((entries) => entries[0].isIntersecting && load(), { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [enabled, load, next, error]);

  return { rows, next, loading, error, load, sentinel };
}

function MonthSection({
  ctx,
  month,
  open,
  onToggle,
  initial,
}: {
  ctx: Ctx;
  month: MonthInfo;
  open: boolean;
  onToggle: () => void;
  initial: EventPage | null;
}) {
  const { sentinel, ...p } = usePagedEvents(ctx, month.key, initial, open);
  const count = month.count;
  return (
    <section>
      <h2 className="mb-1">
        <button
          onClick={onToggle}
          aria-expanded={open}
          className="flex w-full items-center gap-2 text-left text-xs font-semibold uppercase tracking-wider text-neutral-400 hover:text-neutral-200"
        >
          <span className={`inline-block transition-transform ${open ? "rotate-90" : ""}`} aria-hidden>
            ▸
          </span>
          {month.label}
          <span className="font-normal normal-case tracking-normal text-neutral-500">
            {count} {count === 1 ? "event" : "events"}
          </span>
        </button>
      </h2>
      {open && (
        <>
          {p.rows.length > 0 && <EventList rows={p.rows} today={ctx.today} />}
          <Sentinel ref={sentinel} error={p.error} busy={p.loading || (p.next !== null && p.rows.length === 0)} onRetry={p.load} />
        </>
      )}
    </section>
  );
}

function FlatList({ ctx, initial }: { ctx: Ctx; initial: EventPage }) {
  const { sentinel, ...p } = usePagedEvents(ctx, "", initial, true);
  // Group consecutive results by month.
  const groups: [string, EventRow[]][] = [];
  for (const r of p.rows) {
    const key = r.start.slice(0, 7);
    if (groups.at(-1)?.[0] === key) groups.at(-1)![1].push(r);
    else groups.push([key, [r]]);
  }
  return (
    <div className="space-y-4">
      {groups.map(([key, rows]) => (
        <section key={key}>
          <h2 className="mb-1 text-xs font-semibold uppercase tracking-wider text-neutral-400">{monthName(key)}</h2>
          <EventList rows={rows} today={ctx.today} />
        </section>
      ))}
      <Sentinel ref={sentinel} error={p.error} busy={p.loading} onRetry={p.load} />
    </div>
  );
}

function Sentinel({
  ref,
  error,
  busy,
  onRetry,
}: {
  ref: RefObject<HTMLDivElement | null>;
  error: string | null;
  busy: boolean;
  onRetry: () => void;
}) {
  return (
    <div ref={ref} className="py-2 text-center text-xs text-neutral-500">
      {error ? (
        <span>
          Couldn&apos;t load events ({error}).{" "}
          <button onClick={onRetry} className="text-sky-300 hover:underline">
            Try again
          </button>
        </span>
      ) : busy ? (
        "Loading…"
      ) : null}
    </div>
  );
}

function EventList({ rows, today }: { rows: EventRow[]; today: string }) {
  return (
    <ul className="divide-y divide-white/5 rounded-xl border border-white/10 bg-white/[0.03]">
      {rows.map((r) => {
        const live = r.start.slice(0, 10) <= today && today <= r.end.slice(0, 10);
        return (
          <li key={r.href} className="relative flex items-center gap-3 px-3 py-2 hover:bg-white/[0.03]">
            <div className="flex shrink-0 flex-col items-center gap-1 sm:flex-row sm:gap-2">
              <ProgramBadge program={r.program} />
              <EventTypeBadge kind={r.kind} />
            </div>
            <div className="min-w-0 flex-1">
              <Link href={r.href} className="block truncate font-medium hover:text-sky-300 after:absolute after:inset-0">
                {r.name}
              </Link>
              <div className="truncate text-xs text-neutral-500">
                {r.where}
                {` · ${r.kind.label}${r.remote ? " (remote)" : ""}`}
                <span className="ml-1.5 font-mono text-neutral-600">{r.code}</span>
              </div>
            </div>
            <div className="shrink-0 text-xs text-neutral-400">
              {live ? <span className="font-bold text-red-400">● LIVE</span> : short(r.start) + (r.end !== r.start ? ` – ${short(r.end)}` : "")}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
