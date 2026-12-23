"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/** Event data is refreshed about once a minute, so checking more often finds nothing new. */
const CHECK_MS = 60_000;
/** Reloads for one version before waiting for the next: the page may still be rendered from the older copy. */
const TRIES = 3;

/**
 * Keeps a live event's page current. It asks for the data's version while the tab is visible, and
 * reloads the page's data only when that differs from the `version` on screen. Shows nothing itself.
 *
 * On a match's page the event header's copy stays quiet: the match's own copy checks the event too.
 */
export function LiveUpdates({ program, event, match, version }: { program: "frc" | "ftc"; /** "2026hiho" */ event: string; /** On a match's page: "qm12" */ match?: string; version: string }) {
  const router = useRouter();
  const onMatch = /\/matches\/[^/]+\/?$/.test(usePathname());
  const quiet = !match && onMatch;
  // Survives the new `version` a reload brings, so a page that stays behind isn't reloaded forever.
  const tried = useRef<{ version: string; count: number }>({ version: "", count: 0 });

  useEffect(() => {
    if (quiet) return;
    const stop = new AbortController();
    const qs = new URLSearchParams({ program, event, ...(match && { match }) });
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch(`/api/events/version?${qs}`, { signal: stop.signal, cache: "no-store" });
        if (!res.ok) return;
        const latest = ((await res.json()) as { version: string }).version;
        if (stop.signal.aborted || latest === version) return;
        const t = tried.current;
        if (t.version !== latest) tried.current = { version: latest, count: 0 };
        if (tried.current.count >= TRIES) return;
        tried.current.count++;
        router.refresh();
      } catch {} // try again next time
    };
    const id = setInterval(check, CHECK_MS);
    // Coming back to the tab shouldn't mean waiting for the next check.
    document.addEventListener("visibilitychange", check);
    return () => {
      stop.abort();
      clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, [router, program, event, match, version, quiet]);

  return null;
}
