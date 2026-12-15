"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { TeamAvatar } from "@/components/TeamAvatar";
import { ColumnPicker } from "./ColumnPicker";
import { listQueryString, type ListQuery } from "@/lib/teams/filters";
import type { ListRow, StatCatalog, TeamPage } from "@/lib/teams/types";

const fmt = (v: number | null, digits: number) => (v === null ? "–" : v.toFixed(digits));

/** Keep each team's first row (sources may list a team more than once, best result first). */
function uniqueTeams(rows: ListRow[], seen = new Set<number>()): ListRow[] {
  return rows.filter((r) => !seen.has(r.n) && (seen.add(r.n), true));
}

/**
 * Infinite-scroll team table. The server renders the first page; each further page (50 teams) is
 * fetched from /api/teams/{program} when the bottom of the list comes near the viewport.
 * Remount it (key) when the filters change.
 */
export function TeamTable({
  program,
  season,
  catalog,
  q,
  initial,
}: {
  program: "frc" | "ftc";
  season: number;
  catalog: StatCatalog;
  q: ListQuery;
  initial: TeamPage;
}) {
  const router = useRouter();
  const [sorting, startSort] = useTransition();
  const [rows, setRows] = useState<ListRow[]>(() => uniqueTeams(initial.rows));
  const [next, setNext] = useState<number | null>(initial.next);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const byKey = useMemo(() => new Map(catalog.stats.map((s) => [s.key, s])), [catalog]);
  const valid = useCallback((list: string[]) => list.filter((k) => byKey.has(k)), [byKey]);
  const storeKey = `scouty:${program}:cols`;

  // Column choice: from the URL, else the last choice on this device, else the defaults.
  const [colKeys, setColKeys] = useState<string[]>(() => (valid(q.cols).length ? valid(q.cols) : catalog.defaults));
  useEffect(() => {
    if (q.cols.length) return;
    try {
      const saved = valid(JSON.parse(localStorage.getItem(storeKey) ?? "[]"));
      // Restoring a saved preference after hydration (the server can't see localStorage).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved.length) setColKeys(saved);
    } catch {}
  }, [q.cols.length, storeKey, valid]);

  const changeCols = (next: string[]) => {
    setColKeys(next);
    try {
      // Keep saved columns that only exist in other seasons' games.
      const saved: string[] = JSON.parse(localStorage.getItem(storeKey) ?? "[]");
      localStorage.setItem(storeKey, JSON.stringify([...next, ...saved.filter((k) => !byKey.has(k))]));
    } catch {}
    // Display-only: update the URL without a server round trip.
    window.history.replaceState(null, "", `?${listQueryString({ ...q, cols: next })}`);
  };
  const cols = colKeys.map((k) => byKey.get(k)!).filter(Boolean);
  const sortKey = q.sort || catalog.defaultSort;
  const sortStat = byKey.get(sortKey);
  const busy = useRef(false);

  const loadMore = useCallback(async () => {
    if (busy.current || next === null) return;
    busy.current = true;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/teams/${program}?${listQueryString(q, { offset: next }, false)}`);
      const page = (await res.json()) as TeamPage;
      if (!res.ok || page.error) throw new Error(page.error ?? `HTTP ${res.status}`);
      setRows((cur) => [...cur, ...uniqueTeams(page.rows, new Set(cur.map((r) => r.n)))]);
      setNext(page.next);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, [next, program, q]);

  // Load the next page when the sentinel below the table is within ~600px of the viewport.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || next === null || error) return;
    const io = new IntersectionObserver((entries) => entries[0].isIntersecting && loadMore(), { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore, next, error]);

  const sortBy = (key: string) => {
    const patch = sortKey === key ? { asc: !q.asc } : { sort: key, asc: false };
    const qs = listQueryString({ ...q, ...patch, cols: colKeys });
    startSort(() => router.push(`?${qs}`, { scroll: false }));
  };

  const hasRecord = rows.some((r) => r.record);
  const max = Math.max(0, ...rows.map((r) => r.v[sortKey] ?? 0));
  const th = "border-b border-white/10 px-2 py-2 font-medium";

  return (
    <div className={sorting ? "opacity-60 transition-opacity" : ""}>
      <div className="mb-3 flex flex-wrap items-center justify-end gap-3 text-sm">
        {sortStat && !colKeys.includes(sortKey) && (
          <span className="text-neutral-400">
            Sorted by <span className="text-neutral-200">{sortStat.label}</span> {q.asc ? "▲" : "▼"}
          </span>
        )}
        <ColumnPicker stats={catalog.stats} cols={colKeys} defaults={catalog.defaults} onChange={changeCols} />
      </div>
      <div className="-mx-4 overflow-x-auto sm:mx-0">
        <table className="w-full min-w-max border-collapse text-sm">
          <thead>
            <tr className="text-xs uppercase tracking-wider text-neutral-400">
              <th className={`${th} text-right`}>#</th>
              <th className={`${th} text-left`}>Team</th>
              <th className={`${th} text-left`}>Location</th>
              {hasRecord && <th className={`${th} text-right`}>W-L-T</th>}
              {cols.map((c) => (
                <th key={c.key} className={`${th} text-right`} title={c.sortable ? c.title : `${c.title ?? c.label} (can't sort by this)`}>
                  {c.sortable ? (
                    <button
                      onClick={() => sortBy(c.key)}
                      className={`uppercase tracking-wider hover:text-neutral-100 ${sortKey === c.key ? "text-sky-300" : ""}`}
                    >
                      {c.label}
                      {sortKey === c.key ? (q.asc ? " ▲" : " ▼") : ""}
                    </button>
                  ) : (
                    c.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => (
              <tr key={r.n} className="hover:bg-white/[0.03]">
                <td className="border-b border-white/5 px-2 py-1.5 text-right tabular-nums text-neutral-400">{idx + 1}</td>
                <td className="border-b border-white/5 px-2 py-1.5">
                  <div className="flex items-center gap-2.5">
                    <TeamAvatar program={program} number={r.n} size={28} />
                    <div className="min-w-0">
                      <Link href={`/${program}/team/${r.n}?${program === "frc" ? "year" : "season"}=${season}`} className="text-sky-300 hover:underline">
                        {r.n}
                      </Link>{" "}
                      <span className="text-neutral-300">{r.name}</span>
                      {r.sub && (
                        <Link href={r.sub.href} className="block max-w-72 truncate text-xs text-neutral-500 hover:text-neutral-300 hover:underline">
                          {r.sub.label}
                        </Link>
                      )}
                    </div>
                  </div>
                </td>
                <td className="border-b border-white/5 px-2 py-1.5 text-neutral-400">
                  {r.place}
                  {r.tag && <span className="ml-1.5 text-xs text-neutral-500">{r.tag}</span>}
                </td>
                {hasRecord && (
                  <td className="border-b border-white/5 px-2 py-1.5 text-right tabular-nums text-neutral-300">{r.record ?? "–"}</td>
                )}
                {cols.map((c) => {
                  const val = r.v[c.key] ?? null;
                  const sorted = sortKey === c.key;
                  return (
                    <td key={c.key} className="border-b border-white/5 px-2 py-1.5 text-right tabular-nums">
                      <div className={sorted ? "font-semibold text-neutral-50" : "text-neutral-300"}>{fmt(val, c.digits)}</div>
                      {sorted && !q.asc && val !== null && max > 0 && (
                        <div className="ml-auto mt-0.5 h-0.5 w-16 rounded bg-white/5">
                          <div className="ml-auto h-0.5 rounded bg-sky-400/70" style={{ width: `${Math.max(0, (val / max) * 100)}%` }} />
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div ref={sentinel} className="py-3 text-center text-sm text-neutral-500">
        {error ? (
          <span>
            Couldn&apos;t load more ({error}).{" "}
            <button onClick={loadMore} className="text-sky-300 hover:underline">
              Try again
            </button>
          </span>
        ) : loading ? (
          "Loading more teams…"
        ) : next === null && rows.length > 0 ? (
          `That's all ${rows.length.toLocaleString()} teams.`
        ) : rows.length === 0 ? (
          "No teams match these filters."
        ) : null}
      </div>
    </div>
  );
}
