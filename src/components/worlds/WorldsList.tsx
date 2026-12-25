"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Program, WorldsPage } from "@/lib/worlds/build";
import { OpenSpots, WorldsGroups } from "./WorldsGroups";

/**
 * Spots earned, then spots still open. The server renders the first page; the rest come from
 * /api/worlds as the bottom comes near. Remount it (key) when the filters change.
 */
export function WorldsList({ program, season, region, regionName, today, initial, empty }: { program: Program; season: number; region: string; regionName: string; today: string; initial: WorldsPage; empty: string }) {
  const [groups, setGroups] = useState(initial.groups);
  const [next, setNext] = useState(initial.next);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  /** The event a link pointed at (#event), until it's on the page. */
  const target = useRef("");

  const loadMore = useCallback(async () => {
    if (busy.current || next === null) return;
    busy.current = true;
    setLoading(true);
    setError(false);
    try {
      const params = new URLSearchParams({ program, season: String(season), offset: String(next) });
      if (region) params.set("region", region);
      if (target.current) params.set("through", target.current);
      const res = await fetch(`/api/worlds?${params}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const page = (await res.json()) as WorldsPage;
      // The list can grow between pages, which moves events down into the next one.
      setGroups((cur) => [...cur, ...page.groups.filter((g) => !cur.some((c) => c.key === g.key))]);
      setNext(page.next);
    } catch {
      setError(true);
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, [next, program, season, region]);

  // A link to one event (#event) may point past the first page: load through it, then go there.
  useEffect(() => {
    const key = decodeURIComponent(location.hash.slice(1));
    if (!key || initial.next === null || initial.groups.some((g) => g.key === key)) return;
    target.current = key;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the server can't see the hash
    void loadMore();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the page opens
  }, []);
  useEffect(() => {
    if (!target.current || groups === initial.groups) return;
    document.getElementById(target.current)?.scrollIntoView();
    target.current = "";
  }, [groups, initial.groups]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || next === null || error) return;
    const io = new IntersectionObserver((entries) => entries[0].isIntersecting && loadMore(), { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore, next, error]);

  const earned = groups.filter((g) => g.progress !== "open" && !g.away);
  const away = groups.filter((g) => g.away);
  const open = groups.filter((g) => g.progress === "open");
  return (
    <>
      {(earned.length > 0 || !away.length) && (
        <Section title="Spots earned">{earned.length ? <WorldsGroups program={program} groups={earned} today={today} /> : <p className="text-sm text-neutral-400">{empty}</p>}</Section>
      )}
      {away.length > 0 && (
        <Section title={`Won outside ${regionName}`}>
          <p className="mb-3 text-sm text-neutral-400">Teams from {regionName} that earned their spot at an event somewhere else.</p>
          <WorldsGroups program={program} groups={away} today={today} />
        </Section>
      )}
      {open.length > 0 && (
        <Section title="Still to come">
          <OpenSpots groups={open} today={today} />
        </Section>
      )}
      <div ref={sentinel} aria-live="polite" className="text-center text-sm text-neutral-500 empty:hidden">
        {error ? (
          <>
            Couldn&apos;t load more.{" "}
            <button type="button" onClick={loadMore} className="tap text-sky-300 hover:underline">
              Try again
            </button>
          </>
        ) : next !== null ? (
          <span className={loading ? "" : "invisible"}>Loading more…</span>
        ) : null}
      </div>
    </>
  );
}

/** Looks like Card, which can't be used here because its file has server-only code. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-neutral-400">{title}</h2>
      {children}
    </section>
  );
}
