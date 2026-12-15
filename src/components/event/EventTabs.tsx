"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { label: "Results", path: "", also: ["/playoffs", "/bracket"] },
  { label: "Rankings", path: "/rankings" },
  { label: "Awards", path: "/awards" },
  { label: "Teams", path: "/teams" },
  { label: "Insights", path: "/insights" },
];

const RESULT_VIEWS = [
  { label: "Qualifications", path: "" },
  { label: "Playoffs", path: "/playoffs" },
  { label: "Bracket", path: "/bracket" },
];

export function EventTabs({ basePath }: { basePath: string }) {
  const pathname = decodeURIComponent(usePathname() ?? "");
  const sub = pathname.toLowerCase().startsWith(basePath.toLowerCase()) ? pathname.slice(basePath.length) : "";
  const onResults = sub === "" || sub === "/" || TABS[0].also!.includes(sub) || sub.startsWith("/matches/");

  return (
    <div className="space-y-2">
      <nav className="flex gap-1 overflow-x-auto shadow-[inset_0_-1px_0_rgba(255,255,255,0.1)]">
        {TABS.map((t) => {
          const active = t.path === "" ? onResults : sub === t.path;
          return (
            <Link
              key={t.label}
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
      {onResults && (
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
