// Usable from client components: keep server-only imports out.
import type { ReactNode } from "react";
import { precise } from "@/lib/format";
import type { Tier } from "@/lib/percentile";

// No red or sky blue here: those mean the alliances. The two greens differ in lightness
// (dark fill vs bright fill with dark text), so they stay apart at a glance.
const TONE: Record<Tier, string> = {
  top: "bg-violet-600 text-white",
  high: "bg-emerald-400 text-neutral-950",
  good: "bg-emerald-800/70 text-emerald-100",
  mid: "",
  low: "bg-amber-700/35 text-amber-200",
};
const NAME: Record<Tier, string | undefined> = {
  top: "Top 1%",
  high: "Top 10%",
  good: "Top 25%",
  mid: undefined,
  low: "Bottom 25%",
};

/**
 * A value on its percentile color. `fixed` is for stats colored by fixed steps, not percentiles.
 * Pass the number as `v`, and the `digits` it's shown with, to give more decimals on hover.
 */
export function Tinted({ tier, children, fixed = false, v, digits }: { tier: Tier; children: ReactNode; fixed?: boolean; v?: number | null; digits?: number }) {
  const filled = tier !== "mid";
  return (
    <span title={[precise(v, digits), fixed ? undefined : NAME[tier]].filter(Boolean).join(" · ") || undefined} className={`${filled ? "-mx-1.5 inline-block rounded px-1.5" : ""} ${TONE[tier]}`}>
      {children}
    </span>
  );
}

const KEY: [Tier, string][] = [
  ["low", "0–25"],
  ["mid", "25–75"],
  ["good", "75–90"],
  ["high", "90–99"],
  ["top", "99–100"],
];
const RP_KEY: [Tier, string][] = [
  ["mid", "under 0.5"],
  ["good", "0.5–0.75"],
  ["high", "0.75–1"],
  ["top", "over 1"],
];

function Swatches({ items }: { items: [Tier, string][] }) {
  return items.map(([tier, label]) => (
    <span key={label} className={`rounded px-1.5 py-0.5 tabular-nums ${TONE[tier] || "text-neutral-300"}`}>
      {label}
    </span>
  ));
}

/** What the colors mean. `note` says who the values are compared with. */
export function PercentileKey({ note, rp = false }: { note: string; rp?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-neutral-400">
      <span className="flex flex-wrap items-center gap-1">
        <span className="mr-1">Percentile {note}:</span>
        <Swatches items={KEY} />
      </span>
      {rp && (
        <span className="flex flex-wrap items-center gap-1">
          <span className="mr-1">RP columns:</span>
          <Swatches items={RP_KEY} />
        </span>
      )}
    </div>
  );
}
