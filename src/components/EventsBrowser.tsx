"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { EventTypeBadge } from "@/components/EventTypeBadge";
import type { EventPage, EventRow, MonthInfo } from "@/lib/events/list";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const short = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;
const monthName = (key: string) =>
  `${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;

type Ctx = { program: "frc" | "ftc"; season: number; today: string };

/**
 * A season's events, grouped by month. Months start collapsed except the current one; a month's
 * events are fetched when it opens, 30 at a time, with more loading as you scroll. Searching
 * switches to a flat, paged list of matches.
 */
export function EventsBrowser({
  program,
  season,
  today,
  months,
  openMonth,
  openPage,
}: Ctx & {
  months: MonthInfo[];
  /** Month expanded on load (the current month), with its first page already rendered. */
  openMonth: string | null;
  openPage: EventPage | null;
}) {
  const ctx = { program, season, today };
  const [input, setInput] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Set<string>>(() => new Set(openMonth ? [openMonth] : []));

  // Search after typing pauses.
  useEffect(() => {
    const t = setTimeout(() => setQ(input.trim()), 300);
    return () => clearTimeout(t);
  }, [input]);

  const visible = months;
  const total = months.reduce((n, m) => n + m.count, 0);
  const allOpen = visible.length > 0 && visible.every((m) => open.has(m.key));
  const toggle = (key: string) =>
    setOpen((cur) => {
      const next = new Set(cur);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Filter by name, event code, city, state, country or type…"
          className="w-full max-w-md rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm placeholder:text-neutral-500 focus:border-sky-400/60 focus:outline-none"
        />
        {!q && <span className="text-sm text-neutral-500">{total} events</span>}
        {!q && visible.length > 1 && (
          <button
            onClick={() => setOpen(allOpen ? new Set() : new Set(visible.map((m) => m.key)))}
            className="ml-auto text-sm text-sky-300 hover:underline"
          >
            {allOpen ? "Collapse all" : "Expand all"}
          </button>
        )}
      </div>

      {q ? (
        <SearchResults key={q} ctx={ctx} q={q} />
      ) : (
        <>
          {visible.map((m) => (
            <MonthSection
              key={m.key}
              ctx={ctx}
              month={m}
              open={open.has(m.key)}
              onToggle={() => toggle(m.key)}
              initial={m.key === openMonth ? openPage : null}
            />
          ))}
          {visible.length === 0 && <p className="text-sm text-neutral-500">No events this season yet.</p>}
        </>
      )}
    </div>
  );
}

/** Pages of events from /api/events, loading the next one when `sentinel` scrolls near view. */
function usePagedEvents(ctx: Ctx, params: Record<string, string>, initial: EventPage | null, enabled: boolean) {
  const [rows, setRows] = useState<EventRow[]>(initial?.rows ?? []);
  const [next, setNext] = useState<number | null>(initial ? initial.next : 0);
  const [total, setTotal] = useState<number | null>(initial?.total ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const qs = new URLSearchParams({ season: String(ctx.season), ...params }).toString();

  const load = useCallback(async () => {
    if (busy.current || next === null) return;
    busy.current = true;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/events/${ctx.program}?${qs}&offset=${next}`);
      const page = (await res.json()) as EventPage & { error?: string };
      if (!res.ok) throw new Error(page.error ?? `HTTP ${res.status}`);
      setRows((cur) => [...cur, ...page.rows]);
      setNext(page.next);
      setTotal(page.total);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, [ctx.program, qs, next]);

  useEffect(() => {
    const el = sentinel.current;
    if (!enabled || !el || next === null || error) return;
    const io = new IntersectionObserver((entries) => entries[0].isIntersecting && load(), { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [enabled, load, next, error]);

  return { rows, next, total, loading, error, load, sentinel };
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
  const { sentinel, ...p } = usePagedEvents(ctx, { month: month.key }, initial, open);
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

function SearchResults({ ctx, q }: { ctx: Ctx; q: string }) {
  const { sentinel, ...p } = usePagedEvents(ctx, { q }, null, true);
  // Group consecutive results by month.
  const groups: [string, EventRow[]][] = [];
  for (const r of p.rows) {
    const key = r.start.slice(0, 7);
    if (groups.at(-1)?.[0] === key) groups.at(-1)![1].push(r);
    else groups.push([key, [r]]);
  }
  return (
    <div className="space-y-4">
      {p.total !== null && <p className="text-sm text-neutral-500">{p.total} matching events</p>}
      {groups.map(([key, rows]) => (
        <section key={key}>
          <h2 className="mb-1 text-xs font-semibold uppercase tracking-wider text-neutral-400">{monthName(key)}</h2>
          <EventList rows={rows} today={ctx.today} />
        </section>
      ))}
      {p.total === 0 ? <p className="text-sm text-neutral-500">No events match.</p> : <Sentinel ref={sentinel} error={p.error} busy={p.loading || (p.next !== null && p.rows.length === 0)} onRetry={p.load} />}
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
        const live = r.start <= today && today <= r.end;
        return (
          <li key={r.href} className="flex items-center gap-3 px-3 py-2">
            <EventTypeBadge kind={r.kind} />
            <div className="min-w-0 flex-1">
              <Link href={r.href} className="block truncate font-medium hover:text-sky-300">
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
