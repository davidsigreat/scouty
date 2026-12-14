"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

export type EventRow = { href: string; name: string; start: string; end: string; where: string; tag: string };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthOf = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const short = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1].slice(0, 3)} ${Number(d.slice(8, 10))}`;

export function EventsBrowser({ rows, today, isCurrent }: { rows: EventRow[]; today: string; isCurrent: boolean }) {
  const [q, setQ] = useState("");
  const [showPast, setShowPast] = useState(!isCurrent);

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const filtered = rows.filter(
      (r) =>
        (showPast || r.end >= today) &&
        (!needle || `${r.name} ${r.where} ${r.tag}`.toLowerCase().includes(needle)),
    );
    const out = new Map<string, EventRow[]>();
    for (const r of filtered) {
      const k = monthOf(r.start);
      out.set(k, [...(out.get(k) ?? []), r]);
    }
    return [...out.entries()];
  }, [rows, q, showPast, today]);

  const count = groups.reduce((n, [, g]) => n + g.length, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter by name, city, state, country or type…"
          className="w-full max-w-md rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm placeholder:text-neutral-500 focus:border-sky-400/60 focus:outline-none"
        />
        {isCurrent && (
          <label className="flex items-center gap-2 text-sm text-neutral-300">
            <input type="checkbox" checked={showPast} onChange={(e) => setShowPast(e.target.checked)} />
            Show past events
          </label>
        )}
        <span className="text-sm text-neutral-500">{count} events</span>
      </div>

      {groups.map(([month, list]) => (
        <section key={month}>
          <h2 className="mb-1 text-xs font-semibold uppercase tracking-wider text-neutral-400">{month}</h2>
          <ul className="divide-y divide-white/5 rounded-xl border border-white/10 bg-white/[0.03]">
            {list.map((r) => {
              const live = r.start <= today && today <= r.end;
              return (
                <li key={r.href} className="flex items-center justify-between gap-3 px-3 py-2">
                  <div className="min-w-0">
                    <Link href={r.href} className="block truncate font-medium hover:text-sky-300">
                      {r.name}
                    </Link>
                    <div className="truncate text-xs text-neutral-500">
                      {r.where}
                      {r.tag ? ` · ${r.tag}` : ""}
                    </div>
                  </div>
                  <div className="shrink-0 text-xs text-neutral-400">
                    {live ? (
                      <span className="font-bold text-red-400">● LIVE</span>
                    ) : (
                      short(r.start) + (r.end !== r.start ? ` – ${short(r.end)}` : "")
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {count === 0 && <p className="text-sm text-neutral-500">No events match.</p>}
    </div>
  );
}
