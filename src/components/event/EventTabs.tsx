"use client";

import Link from "@/components/Link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import type { EventTab } from "@/lib/event/tabs";

const TABS: Record<EventTab, { label: string; path: string }> = {
  about: { label: "About", path: "" },
  preview: { label: "Preview", path: "" },
  prediction: { label: "Prediction", path: "/prediction" },
  picks: { label: "Alliance picks", path: "/alliances" },
  results: { label: "Results", path: "" },
  rankings: { label: "Rankings", path: "/rankings" },
  standings: { label: "Teams & rankings", path: "/rankings" },
  awards: { label: "Awards", path: "/awards" },
  advancement: { label: "Advancement", path: "/advancement" },
  teams: { label: "Teams", path: "/teams" },
  insights: { label: "Insights", path: "/insights" },
};

const RESULT_VIEWS = [
  { label: "Qualifications", path: "" },
  { label: "Playoffs", path: "/playoffs" },
  { label: "Bracket", path: "/bracket" },
];

export function EventTabs({ basePath, tabs }: { basePath: string; tabs: EventTab[] }) {
  const pathname = decodeURIComponent(usePathname() ?? "");
  const sub = pathname.toLowerCase().startsWith(basePath.toLowerCase()) ? pathname.slice(basePath.length) : "";
  // Until scores are in, the event's main address shows the preview and the results move to /results.
  const preview = tabs.includes("preview");
  const atBase = sub === "" || sub === "/";
  const onPreview = sub === "/preview" || (preview && atBase);
  const onResults = !onPreview && (atBase || ["/results", "/playoffs", "/bracket"].includes(sub) || sub.startsWith("/matches/"));
  const qualsPath = preview ? "/results" : "";

  // On phones the tabs scroll sideways, so bring the current one into view.
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = bar.current;
    const on = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && on) el.scrollLeft = on.offsetLeft - el.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [pathname]);

  return (
    <div className="space-y-2">
      <nav ref={bar} aria-label="Event pages" className="-mx-4 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 shadow-[inset_0_-1px_0_rgba(255,255,255,0.1)]">
        {tabs.map((id) => {
          const t = TABS[id];
          const active = id === "preview" ? onPreview : id === "results" ? onResults : t.path === "" ? atBase : sub === t.path || (id === "standings" && sub === "/teams");
          const path = id === "results" ? qualsPath : t.path;
          return (
            <Link
              key={id}
              href={basePath + path}
              aria-current={active ? "page" : undefined}
              className={`tap whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${
                active ? "border-sky-400 text-white" : "border-transparent text-neutral-400 hover:text-neutral-200"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
      {onResults && tabs.includes("results") && (
        <nav className="flex gap-1.5">
          {RESULT_VIEWS.map((v) => {
            const active = v.path === "" ? atBase || sub === "/results" : sub === v.path;
            return (
              <Link
                key={v.label}
                href={basePath + (v.path || qualsPath)}
                className={`tap fill-phone rounded-md px-2.5 py-1 text-sm ${
                  active ? "bg-white/15 text-white" : "bg-white/5 text-neutral-300 hover:bg-white/10"
                }`}
              >
                {v.label}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
