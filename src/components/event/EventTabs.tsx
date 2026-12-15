"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { EventTab } from "@/lib/event/tabs";

const TABS: Record<EventTab, { label: string; path: string }> = {
  about: { label: "About", path: "" },
  preview: { label: "Preview", path: "/preview" },
  results: { label: "Results", path: "" },
  rankings: { label: "Rankings", path: "/rankings" },
  awards: { label: "Awards", path: "/awards" },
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
  const onResults = sub === "" || sub === "/" || sub === "/playoffs" || sub === "/bracket" || sub.startsWith("/matches/");

  return (
    <div className="space-y-2">
      <nav className="flex gap-1 overflow-x-auto shadow-[inset_0_-1px_0_rgba(255,255,255,0.1)]">
        {tabs.map((id) => {
          const t = TABS[id];
          const active = t.path === "" ? onResults : sub === t.path;
          return (
            <Link
              key={id}
              href={basePath + t.path}
              className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${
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
            const active = v.path === "" ? sub === "" || sub === "/" : sub === v.path;
            return (
              <Link
                key={v.label}
                href={basePath + v.path}
                className={`rounded-md px-2.5 py-1 text-sm ${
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
