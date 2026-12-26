"use client";

import Link from "@/components/Link";
import { useMemo, useState } from "react";
import { useWidth } from "@/components/useWidth";
import { precise } from "@/lib/format";
import type { NChart, Program } from "@/lib/event/types";
import { teamNumberOf } from "@/lib/team-id";
import { ticks } from "@/lib/ticks";

const M = { top: 16, right: 20, bottom: 44, left: 48 };
const REACH = 28; // px from a dot that still selects it

/** Teams of an event as dots, with a choice of stat per axis. */
export function EventChart({ chart, program }: { chart: NChart; program: Program }) {
  const [x, setX] = useState(chart.x);
  const [y, setY] = useState(chart.y);
  const [active, setActive] = useState<number | null>(null);
  const [box, width] = useWidth();

  const height = Math.round(Math.min(520, Math.max(320, width * 0.6)));
  const label = (k: string) => chart.axes.find((a) => a.key === k)?.label ?? k;
  // The starting pair adds up to a team's whole score, so diagonals join teams of equal strength.
  const additive = !chart.separate && ((x === chart.x && y === chart.y) || (x === chart.y && y === chart.x));

  const plot = useMemo(() => {
    const pts = chart.points.flatMap((p) => {
      const vx = p.v[x];
      const vy = p.v[y];
      return typeof vx === "number" && typeof vy === "number" ? [{ ...p, vx, vy }] : [];
    });
    if (!pts.length) return null;
    // A little room around the data, always including zero.
    const span = (v: number[]) => {
      const [lo, hi] = [Math.min(0, ...v), Math.max(0, ...v)];
      const pad = (hi - lo || 1) * 0.05;
      return [lo - pad, hi + pad];
    };
    const [x0, x1] = span(pts.map((p) => p.vx));
    const [y0, y1] = span(pts.map((p) => p.vy));
    const within = (lo: number, hi: number, count: number) => ticks(lo, hi, count).filter((t) => t >= lo && t <= hi);
    const xt = within(x0, x1, width < 500 ? 4 : 8);
    const yt = within(y0, y1, 6);
    const sx = (v: number) => M.left + ((v - x0) / (x1 - x0)) * (width - M.left - M.right);
    const sy = (v: number) => height - M.bottom - ((v - y0) / (y1 - y0)) * (height - M.top - M.bottom);
    const dots = pts.map((p) => ({ ...p, cx: sx(p.vx), cy: sy(p.vy) }));

    // Label the strongest teams first; skip a label that would cover another label or a dot.
    const boxes: { l: number; r: number; t: number; b: number }[] = [];
    const labels = new Set<number>();
    const order = dots.map((_, i) => i).sort((a, b) => dots[b].vx + dots[b].vy - dots[a].vx - dots[a].vy);
    for (const i of order) {
      const d = dots[i];
      const w = String(d.team).length * 3.6 + 2;
      const r = { l: d.cx - w, r: d.cx + w, t: d.cy - 20, b: d.cy - 7 };
      const hitsLabel = boxes.some((o) => r.l < o.r && r.r > o.l && r.t < o.b && r.b > o.t);
      const hitsDot = dots.some((o, j) => j !== i && o.cx > r.l - 4 && o.cx < r.r + 4 && o.cy > r.t - 4 && o.cy < r.b + 4);
      if (hitsLabel || hitsDot || r.t < 0) continue;
      boxes.push(r);
      labels.add(i);
    }

    const sums = additive ? ticks(x0 + y0, x1 + y1, 7).filter((s) => s > x0 + y0 && s < x1 + y1) : [];
    const diagonals = sums.map((s) => {
      const a = Math.max(x0, s - y1);
      const b = Math.min(x1, s - y0);
      return { s, x1: sx(a), y1: sy(s - a), x2: sx(b), y2: sy(s - b) };
    });
    return { dots, labels, xt, yt, sx, sy, diagonals };
  }, [chart, x, y, width, height, additive]);

  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!plot) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * width;
    const py = ((e.clientY - r.top) / r.height) * height;
    let best: number | null = null;
    let dist = REACH;
    for (const [i, d] of plot.dots.entries()) {
      const n = Math.hypot(d.cx - px, d.cy - py);
      if (n < dist) {
        best = i;
        dist = n;
      }
    }
    setActive(best);
  };

  const sel = active !== null ? plot?.dots[active] : undefined;
  const href = (team: number | string) => `/${program}/team/${teamNumberOf(team)}`;
  const axisSelect = (name: string, value: string, set: (v: string) => void) => (
    <label className="flex flex-col gap-1 text-xs text-neutral-400 max-sm:w-full">
      {name}
      <select
        value={value}
        onChange={(e) => {
          set(e.target.value);
          setActive(null);
        }}
        className="rounded-md border border-white/10 bg-neutral-900 px-2 py-1.5 text-sm text-neutral-100 focus:border-sky-400 focus:outline-none"
      >
        {chart.axes.map((a) => (
          <option key={a.key} value={a.key}>
            {a.label}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        {axisSelect("Across (X)", x, setX)}
        {axisSelect("Up (Y)", y, setY)}
      </div>
      <div ref={box} className="relative" onPointerLeave={() => setActive(null)}>
        {plot ? (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="block w-full touch-pan-y select-none"
            role="img"
            aria-label={`Teams by ${label(x)} and ${label(y)}. The same numbers are in the table below.`}
            onPointerMove={pick}
            onPointerDown={pick}
          >
            {plot.yt.map((t) => (
              <g key={t}>
                <line x1={M.left} x2={width - M.right} y1={plot.sy(t)} y2={plot.sy(t)} className={t === 0 ? "stroke-white/25" : "stroke-white/[0.07]"} />
                <text x={M.left - 8} y={plot.sy(t)} dy="0.32em" textAnchor="end" className="fill-neutral-500 text-[11px] tabular-nums">
                  {t}
                </text>
              </g>
            ))}
            {plot.xt.map((t) => (
              <g key={t}>
                <line x1={plot.sx(t)} x2={plot.sx(t)} y1={M.top} y2={height - M.bottom} className={t === 0 ? "stroke-white/25" : "stroke-white/[0.07]"} />
                <text x={plot.sx(t)} y={height - M.bottom + 16} textAnchor="middle" className="fill-neutral-500 text-[11px] tabular-nums">
                  {t}
                </text>
              </g>
            ))}
            {plot.diagonals.map((d) => (
              <line key={d.s} x1={d.x1} y1={d.y1} x2={d.x2} y2={d.y2} strokeDasharray="4 5" className="stroke-white/20" />
            ))}
            <text x={(M.left + width - M.right) / 2} y={height - 6} textAnchor="middle" className="fill-neutral-400 text-xs">
              {label(x)}
            </text>
            <text transform={`translate(12 ${(M.top + height - M.bottom) / 2}) rotate(-90)`} textAnchor="middle" className="fill-neutral-400 text-xs">
              {label(y)}
            </text>
            {plot.dots.map((d, i) => (
              <circle
                key={d.team}
                cx={d.cx}
                cy={d.cy}
                r={i === active ? 7 : 5}
                strokeWidth={1.5}
                className={i === active ? "fill-sky-300 stroke-white" : "fill-sky-400/60 stroke-neutral-950"}
              />
            ))}
            {plot.dots.map((d, i) =>
              plot.labels.has(i) ? (
                <text key={d.team} x={d.cx} y={d.cy - 10} textAnchor="middle" className="pointer-events-none fill-neutral-200 text-[11px] font-medium">
                  {d.team}
                </text>
              ) : null,
            )}
          </svg>
        ) : (
          <p className="text-sm text-neutral-500">No team has both of these stats yet.</p>
        )}
        {sel && (
          <div
            className="pointer-events-none absolute z-10 w-48 rounded-lg border border-white/15 bg-neutral-900 px-3 py-2 text-xs shadow-xl"
            style={{
              left: Math.min(Math.max(sel.cx - 96, 0), width - 192),
              top: sel.cy > 130 ? sel.cy - 14 : sel.cy + 14,
              transform: sel.cy > 130 ? "translateY(-100%)" : undefined,
            }}
          >
            <Link href={href(sel.team)} className="pointer-events-auto block truncate text-sm font-semibold text-sky-300 hover:underline">
              {sel.team} <span className="font-normal text-neutral-300">{sel.name}</span>
            </Link>
            {[...new Set([x, y, chart.total])].map((k) => (
              <div key={k} className="flex justify-between gap-2">
                <span className="text-neutral-400">{label(k)}</span>
                <span className="tabular-nums text-neutral-100">{precise(sel.v[k]) ?? sel.v[k]?.toFixed(1) ?? "–"}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <p className="text-xs text-neutral-500">
        {additive && "Teams along the same dashed line add up to the same total. "}
        Point at or tap a dot for its numbers. {chart.note}
      </p>
      <details className="text-sm">
        <summary className="cursor-pointer text-neutral-400 hover:text-neutral-200">Show as a table</summary>
        <div className="mt-2 max-h-96 overflow-auto">
          <table className="w-full min-w-max border-collapse">
            <thead>
              <tr className="text-xs text-neutral-400">
                <th className="px-2 py-1 text-left font-medium">Team</th>
                {chart.axes.map((a) => (
                  <th key={a.key} className="px-2 py-1 text-right font-medium">
                    {a.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...chart.points]
                .sort((a, b) => (b.v[chart.total] ?? -Infinity) - (a.v[chart.total] ?? -Infinity))
                .map((p) => (
                  <tr key={p.team} className="border-t border-white/5">
                    <td className="px-2 py-1">
                      <Link href={href(p.team)} className="text-sky-300 hover:underline">
                        {p.team}
                      </Link>{" "}
                      <span className="text-neutral-400">{p.name}</span>
                    </td>
                    {chart.axes.map((a) => (
                      <td key={a.key} title={precise(p.v[a.key])} className="px-2 py-1 text-right tabular-nums">
                        {p.v[a.key]?.toFixed(1) ?? "–"}
                      </td>
                    ))}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
