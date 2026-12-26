"use client";

import Link from "@/components/Link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useWidth } from "@/components/useWidth";
import { precise } from "@/lib/format";
import { HISTORY_STATS, MAX_COMPARED, type TeamHistory } from "@/lib/teams/history-types";
import { ticks } from "@/lib/ticks";

// Checked for color blindness and contrast on the card background; keep the order.
const COLORS = ["#3987e5", "#d95926", "#199e70", "#c98500", "#d55181"];
const M = { top: 12, right: 52, bottom: 40, left: 44 };

type Loaded = TeamHistory | "loading" | "none" | "error";

/** Lines of teams' EPA (FRC, per match) or OPR (FTC, per event) through a season. */
export function HistoryChart({
  program,
  season,
  seasonLabel,
  teams: initial,
  syncUrl = false,
  onTeams,
}: {
  program: "frc" | "ftc";
  season: number;
  seasonLabel: string;
  teams: number[];
  /** Keep the teams in the address (?teams=), for the Compare page. */
  syncUrl?: boolean;
  /** Told the teams whenever one is added or removed. */
  onTeams?: (teams: number[]) => void;
}) {
  const stats = HISTORY_STATS[program];
  // Each team keeps its color slot, so removing one doesn't recolor the others.
  const [slots, setSlots] = useState<(number | null)[]>(() => COLORS.map((_, i) => initial[i] ?? null));
  const [data, setData] = useState<Record<number, Loaded>>({});
  const [stat, setStat] = useState<string>(stats[0].key);
  const [input, setInput] = useState("");
  const [problem, setProblem] = useState("");
  const [hover, setHover] = useState<number | null>(null);
  const [box, width] = useWidth();
  const asked = useRef(new Set<number>());

  const teams = useMemo(() => slots.flatMap((team, slot) => (team === null ? [] : [{ team, color: COLORS[slot] }])), [slots]);

  useEffect(() => {
    for (const { team } of teams) {
      if (asked.current.has(team)) continue;
      asked.current.add(team);
      fetch(`/api/teams/${program}/history?team=${team}&season=${season}`)
        .then(async (r): Promise<Loaded> => (r.ok ? ((await r.json()) as TeamHistory) : r.status === 404 ? "none" : "error"))
        .catch((): Loaded => "error")
        .then((d) => setData((cur) => ({ ...cur, [team]: d })));
    }
  }, [teams, program, season]);

  const change = (next: (number | null)[]) => {
    setSlots(next);
    setHover(null);
    const list = next.filter((t) => t !== null);
    onTeams?.(list);
    if (!syncUrl) return;
    const params = new URLSearchParams(window.location.search);
    if (list.length) params.set("teams", list.join(","));
    else params.delete("teams");
    window.history.replaceState(null, "", `?${params}`);
  };
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(input);
    const free = slots.indexOf(null);
    if (!Number.isInteger(n) || n <= 0 || n >= 1_000_000) return setProblem("Type a team number.");
    if (slots.includes(n)) return setProblem(`Team ${n} is already shown.`);
    if (free < 0) return setProblem(`Up to ${MAX_COMPARED} teams fit. Remove one first.`);
    setProblem("");
    setInput("");
    change(slots.map((t, i) => (i === free ? n : t)));
  };
  const retry = (team: number) => {
    asked.current.delete(team);
    setData((cur) => ({ ...cur, [team]: "loading" }));
    setSlots((cur) => [...cur]);
  };

  const height = Math.round(Math.min(400, Math.max(260, width * 0.45)));
  const plot = useMemo(() => {
    const lines = teams.flatMap(({ team, color }) => {
      const d = data[team];
      return d && typeof d === "object" ? [{ team, color, name: d.name, points: d.points }] : [];
    });
    const values = lines.flatMap((l) => l.points.map((p) => p.v[stat])).filter((v): v is number => typeof v === "number");
    if (!values.length) return null;
    const yt = ticks(Math.min(0, ...values), Math.max(...values), 5);
    const [y0, y1] = [yt[0], yt[yt.length - 1]];
    const count = Math.max(...lines.map((l) => l.points.length));
    const last = Math.max(1, count - 1);
    const sx = (i: number) => M.left + (i / last) * (width - M.left - M.right);
    const sy = (v: number) => height - M.bottom - ((v - y0) / (y1 - y0)) * (height - M.top - M.bottom);
    const xt = ticks(0, last, width < 500 ? 4 : 10).filter((t) => Number.isInteger(t) && t <= last);
    const drawn = lines.map((l) => {
      const pts = l.points.flatMap((p, i) => (typeof p.v[stat] === "number" ? [{ i, x: sx(i), y: sy(p.v[stat]!) }] : []));
      return { ...l, pts };
    });
    // Team numbers at the line ends, pushed apart when they would overlap.
    const ends = drawn
      .filter((l) => l.pts.length)
      .map((l) => ({ team: l.team, color: l.color, x: l.pts[l.pts.length - 1].x, y: l.pts[l.pts.length - 1].y }))
      .sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 13);
    return { lines: drawn, ends, yt, xt, sx, sy, last };
  }, [teams, data, stat, width, height]);

  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!plot) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * width;
    const i = Math.round(((px - M.left) / (width - M.left - M.right)) * plot.last);
    setHover(i >= 0 && i <= plot.last ? i : null);
  };

  const waiting = teams.some(({ team }) => data[team] === undefined || data[team] === "loading");
  const statLabel = stats.find((s) => s.key === stat)!.label;
  const unit = program === "frc" ? "Official matches played" : "Event number";
  const control = "rounded-md border border-white/10 bg-neutral-900 px-2 py-1.5 text-sm text-neutral-100 focus:border-sky-400 focus:outline-none";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs text-neutral-400 max-sm:w-full">
          Stat
          <select value={stat} onChange={(e) => setStat(e.target.value)} className={control}>
            {stats.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <form onSubmit={add} className="flex items-end gap-2 max-sm:w-full">
          <label className="flex min-w-0 max-sm:grow flex-col gap-1 text-xs text-neutral-400">
            Compare with
            <input value={input} onChange={(e) => setInput(e.target.value)} inputMode="numeric" placeholder="Team number" className={`${control} w-32 max-sm:w-full`} />
          </label>
          <button type="submit" className="rounded-md bg-white/10 px-3 py-1.5 text-sm hover:bg-white/15">
            Add
          </button>
        </form>
        {problem && (
          <span role="alert" className="pb-1.5 text-sm text-amber-300">
            {problem}
          </span>
        )}
      </div>

      {teams.length > 0 && (
        <ul className="flex flex-wrap gap-2 text-sm">
          {teams.map(({ team, color }) => {
            const d = data[team];
            return (
              <li key={team} className="flex items-center gap-2 rounded-md bg-white/5 py-1 pl-2 pr-1 max-sm:w-full">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
                <Link href={`/${program}/team/${team}?${program === "frc" ? "year" : "season"}=${season}`} className="hover:underline">
                  <span className="font-medium">{team}</span>{" "}
                  {d && typeof d === "object" && <span className="text-neutral-400">{d.name}</span>}
                </Link>
                {d === "none" && <span className="text-neutral-500">no results in {seasonLabel}</span>}
                {d === "error" && (
                  <button type="button" onClick={() => retry(team)} className="text-amber-300 hover:underline">
                    couldn&apos;t load, try again
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => change(slots.map((t) => (t === team ? null : t)))}
                  aria-label={`Remove team ${team}`}
                  className="rounded px-1.5 text-neutral-500 hover:bg-white/10 hover:text-neutral-100 max-sm:ml-auto"
                >
                  ✕
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div ref={box} className="relative" onPointerLeave={() => setHover(null)}>
        {plot ? (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="block w-full touch-pan-y select-none"
            role="img"
            aria-label={`${statLabel} through ${seasonLabel} for ${plot.lines.map((l) => `team ${l.team}`).join(", ")}`}
            onPointerMove={move}
            onPointerDown={move}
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
              <text key={t} x={plot.sx(t)} y={height - M.bottom + 16} textAnchor="middle" className="fill-neutral-500 text-[11px] tabular-nums">
                {program === "frc" ? t : t + 1}
              </text>
            ))}
            <text x={(M.left + width - M.right) / 2} y={height - 4} textAnchor="middle" className="fill-neutral-400 text-xs">
              {unit}
            </text>
            {hover !== null && <line x1={plot.sx(hover)} x2={plot.sx(hover)} y1={M.top} y2={height - M.bottom} className="stroke-white/30" />}
            {plot.lines.map((l) => (
              <g key={l.team}>
                <polyline points={l.pts.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke={l.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                {l.pts
                  .filter((p) => p.i === hover || l.pts.length <= 12)
                  .map((p) => (
                    <circle key={p.i} cx={p.x} cy={p.y} r={4} fill={l.color} strokeWidth={2} className="stroke-neutral-950" />
                  ))}
              </g>
            ))}
            {plot.ends.map((e) => (
              <text key={e.team} x={e.x + 8} y={e.y} dy="0.32em" className="fill-neutral-200 text-[11px] font-medium">
                {e.team}
              </text>
            ))}
          </svg>
        ) : (
          <div className="flex h-40 items-center justify-center text-sm text-neutral-500">
            {waiting ? "Loading…" : teams.length ? `No ${statLabel} to show for ${seasonLabel}.` : "Add a team number to start."}
          </div>
        )}
        {plot && hover !== null && (
          <div
            className="pointer-events-none absolute top-2 z-10 w-60 space-y-1 rounded-lg border border-white/15 bg-neutral-900 px-3 py-2 text-xs shadow-xl"
            style={plot.sx(hover) > width / 2 ? { left: Math.max(0, plot.sx(hover) - 252) } : { left: Math.min(width - 240, plot.sx(hover) + 12) }}
          >
            {plot.lines.map((l) => {
              const p = l.points[hover];
              return p ? (
                <div key={l.team}>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full" style={{ background: l.color }} />
                    <span className="flex-1 font-medium text-neutral-100">{l.team}</span>
                    <span className="tabular-nums text-neutral-100">{precise(p.v[stat]) ?? p.v[stat]?.toFixed(1) ?? "–"}</span>
                  </div>
                  <div className="truncate pl-4 text-neutral-500">{[p.label, p.event].filter(Boolean).join(" · ")}</div>
                </div>
              ) : null;
            })}
          </div>
        )}
      </div>
      <p className="text-xs text-neutral-500">
        {program === "frc"
          ? "Each step is one match played. Offseason events are left out, since they don't count toward EPA. EPA from Statbotics."
          : "Each dot is one event, in date order. OPR depends on who played at the event, so compare events with care. OPR from FTCScout."}
      </p>
    </div>
  );
}
