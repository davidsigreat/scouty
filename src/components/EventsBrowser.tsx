"use client";

import Link from "@/components/Link";
import { Place } from "@/components/Place";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { EventTypeBadge } from "@/components/EventTypeBadge";
import { ProgramBadge } from "@/components/ProgramBadge";
import { byWeek, eventQueryString, monthLabel, type EventFilters } from "@/lib/events/filters";
import type { EventPage, EventRow, GroupInfo } from "@/lib/events/list";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const short = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;

type Ctx = { f: EventFilters; today: string };

/**
 * The events the filters leave, grouped by month or season week. Groups start collapsed except the current one; a
 * group's events are fetched when it opens, 30 at a time, with more loading as you scroll. Searches
 * and short lists (`flat`) show every match instead. Remount it (key) when the filters change.
 */
export function EventsBrowser({
  f,
  today,
  total,
  groups,
  openGroup,
  openPage,
  flat,
}: Ctx & {
  total: number;
  groups: GroupInfo[];
  /** Group expanded on load, with its first page already rendered. */
  openGroup: string | null;
  openPage: EventPage | null;
  flat: EventPage | null;
}) {
  const ctx = { f, today };
  const [open, setOpen] = useState<Set<string>>(() => new Set(openGroup ? [openGroup] : []));
  // An FTC season has some 30 weeks, so during it the ones already over wait behind a button.
  const before = byWeek(f) && openGroup?.startsWith("w") ? groups.findIndex((g) => g.key === openGroup) : 0;
  const [earlier, setEarlier] = useState(false);
  const shown = earlier ? groups : groups.slice(before);
  const allOpen = shown.every((m) => open.has(m.key));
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
        <span className="flex items-center gap-3">
          {shown.length > 1 && (
            <button onClick={() => setOpen(allOpen ? new Set() : new Set(shown.map((m) => m.key)))} className="text-sky-300 hover:underline">
              {allOpen ? "Collapse all" : "Expand all"}
            </button>
          )}
          {f.program && <GroupPicker f={f} />}
        </span>
      </div>
      {!flat && before > 0 && !earlier && (
        <button onClick={() => setEarlier(true)} className="tap rounded-md bg-white/5 px-3 py-1.5 text-sm text-neutral-300 hover:bg-white/10">
          Show earlier weeks ({before})
        </button>
      )}
      {flat ? (
        <FlatList ctx={ctx} initial={flat} />
      ) : (
        shown.map((m) => (
          <GroupSection key={m.key} ctx={ctx} group={m} open={open.has(m.key)} onToggle={() => toggle(m.key)} initial={m.key === openGroup ? openPage : null} />
        ))
      )}
    </div>
  );
}

/** Season weeks or months. Each choice is a link, so it lives in the address with the filters. */
function GroupPicker({ f }: { f: EventFilters }) {
  return (
    <nav aria-label="Group by" className="inline-flex rounded-lg border border-white/10 bg-white/5 p-0.5">
      {(["", "month"] as const).map((by) => (
        <Link
          key={by}
          href={`/events?${eventQueryString({ ...f, by })}`}
          scroll={false}
          aria-current={f.by === by ? "true" : undefined}
          className={`tap rounded-md px-3 py-1 font-medium ${f.by === by ? "bg-white/15 text-neutral-50" : "text-neutral-400 hover:text-neutral-100"}`}
        >
          {by ? "Months" : "Weeks"}
        </Link>
      ))}
    </nav>
  );
}

/** Pages of events from /api/events, loading the next one when `sentinel` scrolls near view. */
function usePagedEvents(ctx: Ctx, group: string, initial: EventPage | null, enabled: boolean) {
  const [rows, setRows] = useState<EventRow[]>(initial?.rows ?? []);
  const [next, setNext] = useState<number | null>(initial ? initial.next : 0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const qs = eventQueryString(ctx.f, { group });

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

function GroupSection({
  ctx,
  group,
  open,
  onToggle,
  initial,
}: {
  ctx: Ctx;
  group: GroupInfo;
  open: boolean;
  onToggle: () => void;
  initial: EventPage | null;
}) {
  const { sentinel, ...p } = usePagedEvents(ctx, group.key, initial, open);
  const count = group.count;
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
          {group.label}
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
  // Group consecutive results.
  const groups: [string, EventRow[]][] = [];
  for (const r of p.rows) {
    const key = r.group ?? monthLabel(r.start.slice(0, 7));
    if (groups.at(-1)?.[0] === key) groups.at(-1)![1].push(r);
    else groups.push([key, [r]]);
  }
  return (
    <div className="space-y-4">
      {groups.map(([key, rows]) => (
        <section key={key}>
          <h2 className="mb-1 text-xs font-semibold uppercase tracking-wider text-neutral-400">{key}</h2>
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
              <Link href={r.href} title={r.where} className="clip-name font-medium hover:text-sky-300 after:absolute after:inset-0">
                {r.name}
              </Link>
              <div className="clip-name text-xs text-neutral-500">
                <Place>{r.where}</Place>
                {` · ${r.kind.label}${r.remote ? " (remote)" : ""}`}
                <span className="ml-1.5 font-mono text-neutral-500">{r.code}</span>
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
