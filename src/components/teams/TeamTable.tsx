"use client";

import Link from "@/components/Link";
import { Place } from "@/components/Place";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { TeamAvatar } from "@/components/TeamAvatar";
import { WorldsStar, WorldsStarKey } from "@/components/worlds/WorldsStar";
import { PercentileKey, Tinted } from "@/components/Percentile";
import { tierOf, type Cutoffs } from "@/lib/percentile";
import { ColumnPicker } from "./ColumnPicker";
import { wltText, type WLT } from "@/lib/teams/record";
import { listQueryString, PAGE_SIZE, type ListQuery } from "@/lib/teams/filters";
import { unpackRows, type PackedPage } from "@/lib/teams/pack";
import type { ListRow, StatCatalog } from "@/lib/teams/types";

// "-0.0" reads like a mistake, so drop the sign when a value rounds to zero.
const fmt = (v: number | null, digits: number) => (v === null ? "–" : v.toFixed(digits).replace(/^-(0(\.0+)?)$/, "$1"));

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
  initial: PackedPage;
}) {
  const router = useRouter();
  const [sorting, startSort] = useTransition();
  const [rows, setRows] = useState<ListRow[]>(() => uniqueTeams(unpackRows(initial)));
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

  const sortKey = q.sort || catalog.defaultSort;
  const [view, setView] = useState(q.view);
  const breakdown = view === "breakdown" && catalog.breakdown.length > 0;
  const changeView = (next: ListQuery["view"]) => {
    setView(next);
    // Don't stay sorted by a column the other view doesn't show.
    const shown = next === "breakdown" ? catalog.breakdown.flatMap((s) => s.keys) : colKeys;
    if (sortKey !== catalog.defaultSort && !shown.includes(sortKey)) {
      startSort(() => router.push(`?${listQueryString({ ...q, sort: "", asc: false, cols: colKeys, view: next })}`, { scroll: false }));
      return;
    }
    window.history.replaceState(null, "", `?${listQueryString({ ...q, view: next })}`);
  };

  // Percentile colors arrive after the table: FTC's can take a while the first time each day.
  const [cutoffs, setCutoffs] = useState<Record<string, Cutoffs>>({});
  useEffect(() => {
    const stop = new AbortController();
    fetch(`/api/teams/${program}/percentiles?season=${season}${breakdown ? "&view=breakdown" : ""}`, { signal: stop.signal })
      .then((r) => (r.ok ? r.json() : {}))
      .then((c: Record<string, Cutoffs>) => setCutoffs((cur) => ({ ...cur, ...c })))
      .catch(() => {}); // the table works without colors
    return () => stop.abort();
  }, [program, season, breakdown]);

  // FTC season records need every match a team played, so they arrive after the list.
  const [records, setRecords] = useState<Record<number, WLT | null>>({});
  const asked = useRef(new Set<number>());
  useEffect(() => {
    if (program !== "ftc" || breakdown) return;
    const missing = rows.map((r) => r.n).filter((n) => !asked.current.has(n));
    for (let i = 0; i < missing.length; i += PAGE_SIZE) {
      const part = missing.slice(i, i + PAGE_SIZE);
      part.forEach((n) => asked.current.add(n));
      const none = Object.fromEntries(part.map((n) => [n, null]));
      fetch(`/api/teams/ftc/records?season=${season}&teams=${part.join(",")}`)
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({}))
        .then((got: Record<number, WLT | null>) => setRecords((cur) => ({ ...cur, ...none, ...got })));
    }
  }, [program, season, breakdown, rows]);
  const recordOf = (r: ListRow) => {
    if (program === "frc") return r.record ?? "–";
    const rec = records[r.n];
    return rec ? wltText(rec) : rec === null ? "–" : "…";
  };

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
  const shownKeys = breakdown ? catalog.breakdown.flatMap((s) => s.keys) : colKeys;
  // First column of each Breakdown section, for the divider.
  const starts = new Set(breakdown ? catalog.breakdown.map((s) => s.keys[0]) : []);
  const names = new Map(breakdown ? catalog.breakdown.flatMap((s) => s.keys.map((k, i) => [k, s.names?.[i]] as const)) : []);
  // Breakdown needs more room, so colored values stay clear of the dividers.
  const padX = breakdown ? "px-3.5" : "px-2";
  const divider = (key: string) => (starts.has(key) ? " border-l border-l-white/15" : "");
  const cols = shownKeys.map((k) => byKey.get(k)!).filter(Boolean);
  const sortStat = byKey.get(sortKey);
  const busy = useRef(false);

  const loadMore = useCallback(async () => {
    if (busy.current || next === null) return;
    busy.current = true;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/teams/${program}?${listQueryString(q, { offset: next }, false)}`);
      const page = (await res.json()) as PackedPage;
      if (!res.ok || page.error) throw new Error(page.error ?? `HTTP ${res.status}`);
      setRows((cur) => [...cur, ...uniqueTeams(unpackRows(page), new Set(cur.map((r) => r.n)))]);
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
    const qs = listQueryString({ ...q, ...patch, cols: colKeys, view });
    startSort(() => router.push(`?${qs}`, { scroll: false }));
  };

  const hasRecord = !breakdown && (program === "ftc" || rows.some((r) => r.record));
  const max = Math.max(0, ...rows.map((r) => r.v[sortKey] ?? 0));
  const th = "border-b border-white/10 py-2 font-medium";

  return (
    <div className={sorting ? "opacity-60 transition-opacity" : ""}>
      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm max-sm:gap-1.5">
        {catalog.breakdown.length > 0 && (
          <div className="flex gap-1.5 max-sm:grow-2" role="group" aria-label="View">
            {(["", "breakdown"] as const).map((v) => {
              const on = breakdown === (v === "breakdown");
              return (
                <button
                  key={v}
                  type="button"
                  aria-pressed={on}
                  onClick={() => changeView(v)}
                  className={`rounded-md px-3 py-1.5 font-medium max-sm:grow max-sm:px-1.5 ${on ? "bg-sky-500/20 text-sky-200" : "bg-white/5 text-neutral-300 hover:bg-white/10"}`}
                >
                  {v === "breakdown" ? "Breakdown" : "Overview"}
                </button>
              );
            })}
          </div>
        )}
        <span className="flex-1 max-sm:hidden" />
        {sortStat && !shownKeys.includes(sortKey) && (
          <span className="text-neutral-400 max-sm:order-last max-sm:mt-1 max-sm:basis-full">
            Sorted by <span className="text-neutral-200">{sortStat.label}</span> {q.asc ? "▲" : "▼"}
          </span>
        )}
        {!breakdown && <ColumnPicker stats={catalog.stats} cols={colKeys} defaults={catalog.defaults} onChange={changeCols} />}
      </div>
      {cols.some((c) => cutoffs[c.key]) && (
        <div className="mb-3">
          <PercentileKey
            note={program === "frc" ? `among all ${season} teams` : "among all event results this season"}
            rp={program === "frc" && cols.some((c) => /^rp\d$/.test(c.key))}
          />
        </div>
      )}
      {breakdown && program === "ftc" && <p className="mb-3 text-xs text-neutral-400">Every column is OPR: an estimate of how much the team adds per match at that event.</p>}
      <WorldsStarKey program={program} season={season} teams={rows.map((r) => r.n)} className="mb-3" />
      <div className="-mx-4 overflow-x-auto sm:mx-0">
        <table className="w-full min-w-max border-separate border-spacing-0 text-sm">
          <thead>
            {breakdown && (
              <tr className="text-xs text-neutral-300">
                <th />
                <th className="pin-left" />
                {catalog.breakdown.map((s) => (
                  <th key={s.label} colSpan={s.keys.length} className="border-l border-white/15 px-2 pt-1 text-center font-semibold">
                    {s.label}
                  </th>
                ))}
              </tr>
            )}
            <tr className="text-xs uppercase tracking-wider text-neutral-400">
              <th className={`${th} px-2 text-right`}>#</th>
              <th className={`${th} pin-left px-2 text-left`}>Team</th>
              {!breakdown && <th className={`${th} px-2 text-left`}>Location</th>}
              {hasRecord && (
                <th className={`${th} px-2 text-right`} title="Whole season, playoffs included. Offseason events and scrimmages don't count.">
                  W-L-T
                </th>
              )}
              {cols.map((c) => (
                <th key={c.key} className={`${th} ${padX} whitespace-nowrap text-right${divider(c.key)}`} title={c.sortable ? c.title : `${c.title ?? c.label} (can't sort by this)`}>
                  {c.sortable ? (
                    <button
                      onClick={() => sortBy(c.key)}
                      className={`uppercase tracking-wider hover:text-neutral-100 ${sortKey === c.key ? "text-sky-300" : ""}`}
                    >
                      {names.get(c.key) ?? c.label}
                      {sortKey === c.key ? (q.asc ? " ▲" : " ▼") : ""}
                    </button>
                  ) : (
                    (names.get(c.key) ?? c.label)
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => (
              <tr key={r.n} className="hover:bg-white/[0.03]">
                <td className="border-b border-white/5 px-2 py-1.5 text-right tabular-nums text-neutral-400">{idx + 1}</td>
                <td className="pin-left border-b border-white/5 px-2 py-1.5">
                  <div className="flex max-w-40 items-center gap-2.5 sm:max-w-56 lg:max-w-none">
                    <TeamAvatar program={program} number={r.n} size={28} />
                    <div className="min-w-0">
                      <div className="line-clamp-2 break-words lg:line-clamp-none lg:whitespace-nowrap">
                        <WorldsStar program={program} season={season} team={r.n} />
                        <Link href={`/${program}/team/${r.n}?${program === "frc" ? "year" : "season"}=${season}`} className="text-sky-300 hover:underline">
                          {r.n}
                        </Link>{" "}
                        <span className="text-neutral-300">{r.name}</span>
                      </div>
                      {r.sub && (
                        <Link href={r.sub.href} className="block max-w-72 truncate text-xs text-neutral-500 hover:text-neutral-300 hover:underline">
                          {r.sub.label}
                        </Link>
                      )}
                    </div>
                  </div>
                </td>
                {!breakdown && (
                  <td className="border-b border-white/5 px-2 py-1.5 text-neutral-400">
                    <Place>{r.place}</Place>
                    {r.tag && <span className="ml-1.5 text-xs text-neutral-500">{r.tag}</span>}
                  </td>
                )}
                {hasRecord && (
                  <td className="border-b border-white/5 px-2 py-1.5 text-right tabular-nums text-neutral-300">{recordOf(r)}</td>
                )}
                {cols.map((c) => {
                  const val = r.v[c.key] ?? null;
                  const sorted = sortKey === c.key;
                  return (
                    <td key={c.key} className={`border-b border-white/5 ${padX} py-1.5 text-right tabular-nums${divider(c.key)}`}>
                      <div className={sorted ? "flex items-center justify-end gap-3.5 font-semibold text-neutral-50" : "text-neutral-300"}>
                        {sorted && !q.asc && val !== null && max > 0 && (
                          <span aria-hidden className="h-1.5 w-12 shrink-0 overflow-hidden rounded-full bg-white/5">
                            <span className="block h-full rounded-full bg-sky-400/70" style={{ width: `${Math.max(0, (val / max) * 100)}%` }} />
                          </span>
                        )}
                        {/* Same width in every row, so the bars line up. */}
                        <span className={sorted ? "min-w-[5ch]" : undefined}>
                          <Tinted tier={tierOf(val, cutoffs[c.key])} fixed={/^rp\d$/.test(c.key)} v={val} digits={c.digits}>
                            {fmt(val, c.digits)}
                          </Tinted>
                        </span>
                      </div>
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
