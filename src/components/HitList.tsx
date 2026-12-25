"use client";

import Link from "@/components/Link";
import { SubPlace } from "@/components/Place";
import { useCallback, useEffect, useRef, useState } from "react";
import { EventTypeBadge } from "@/components/EventTypeBadge";
import { TeamAvatar } from "@/components/TeamAvatar";
import type { Hit, HitPage, SearchList } from "@/lib/search/types";

export type HitListState = {
  hits: Hit[];
  next: string | null;
  loading: boolean;
  error: string | null;
  loadMore: () => void;
};

/** A search list that grows page by page. Remount (key) for a new search. */
export function useHitList(list: SearchList, q: string, initial: HitPage): HitListState {
  const [{ hits, next }, setPage] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  const loadMore = useCallback(async () => {
    if (busy.current || next === null) return;
    busy.current = true;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/search/${list}?${new URLSearchParams({ q, cursor: next })}`);
      const page = (await res.json()) as HitPage & { error?: string };
      if (!res.ok) throw new Error(page.error ?? `HTTP ${res.status}`);
      setPage((cur) => {
        const seen = new Set(cur.hits.map((h) => h.href));
        return { hits: [...cur.hits, ...page.hits.filter((h) => !seen.has(h.href))], next: page.next };
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, [list, q, next]);

  return { hits, next, loading, error, loadMore };
}

/** The rows, plus a marker that loads the next page when it comes within ~500px of the screen. */
export function HitList({ list, endNote }: { list: HitListState; endNote?: string }) {
  const { hits, next, loading, error, loadMore } = list;
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || next === null || error) return;
    const io = new IntersectionObserver((entries) => entries[0].isIntersecting && loadMore(), { rootMargin: "500px" });
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore, next, error]);

  return (
    <>
      <ul className="divide-y divide-white/5">
        {hits.map((h) => (
          <li key={h.href} className="relative flex items-center gap-3 py-2 hover:bg-white/[0.03]">
            {h.kind && <EventTypeBadge kind={h.kind} />}
            {h.team && <TeamAvatar program={h.program} number={h.team} size={28} />}
            <div className="min-w-0 flex-1">
              <Link href={h.href} className="clip-name font-medium hover:text-sky-300 after:absolute after:inset-0">
                {h.title}
              </Link>
              {h.sub && <div className="clip-name text-xs text-neutral-500"><SubPlace>{h.sub}</SubPlace></div>}
            </div>
          </li>
        ))}
      </ul>
      <div ref={sentinel} className="pt-2 text-sm text-neutral-500">
        {error ? (
          <span>
            Couldn&apos;t load more ({error}).{" "}
            <button type="button" onClick={loadMore} className="text-sky-300 hover:underline">
              Try again
            </button>
          </span>
        ) : loading || next !== null ? (
          "Loading more…"
        ) : hits.length === 0 ? (
          "No matches."
        ) : (
          endNote
        )}
      </div>
    </>
  );
}
