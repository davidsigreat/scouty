"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { StatDef } from "@/lib/teams/types";

/**
 * Choose which stat columns the team list shows, and in what order.
 * Drag rows (or use the arrows) to reorder; tick stats below to add them.
 */
export function ColumnPicker({
  stats,
  cols,
  defaults,
  onChange,
}: {
  stats: StatDef[];
  cols: string[];
  defaults: string[];
  onChange: (cols: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [dragging, setDragging] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const byKey = useMemo(() => new Map(stats.map((s) => [s.key, s])), [stats]);

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= cols.length || from === to) return;
    const next = [...cols];
    const [c] = next.splice(from, 1);
    next.splice(to, 0, c);
    onChange(next);
  };
  const toggle = (key: string) => onChange(cols.includes(key) ? cols.filter((c) => c !== key) : [...cols, key]);

  const f = filter.trim().toLowerCase();
  const groups = useMemo(() => {
    const m = new Map<string, StatDef[]>();
    for (const s of stats) {
      if (f && !`${s.label} ${s.group} ${s.title ?? ""}`.toLowerCase().includes(f)) continue;
      m.set(s.group, [...(m.get(s.group) ?? []), s]);
    }
    return [...m];
  }, [stats, f]);

  return (
    // The menu opens leftward from the button's right edge, so the button has to end at the right of the toolbar.
    <div ref={box} className="relative ml-auto max-sm:grow">
      <button
        onClick={() => setOpen((o) => !o)}
        className="whitespace-nowrap rounded-md bg-white/5 px-3 py-1.5 text-sm font-medium text-neutral-300 hover:bg-white/10 max-sm:w-full max-sm:px-1.5"
        aria-expanded={open}
      >
        Columns <span className="text-neutral-400 max-[359px]:hidden">({cols.length})</span> ▾
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 flex max-h-[70dvh] w-80 flex-col max-sm:w-[calc(100vw-4rem-2px)] overflow-hidden rounded-lg border border-white/15 bg-neutral-900 shadow-xl">
          <div className="border-b border-white/10 p-3">
            <div className="mb-2 flex items-center justify-between text-xs uppercase tracking-wider text-neutral-400">
              <span>Shown, in order</span>
              <button onClick={() => onChange(defaults)} className="normal-case tracking-normal text-sky-300 hover:underline">
                Reset
              </button>
            </div>
            {cols.length === 0 && <p className="text-sm text-neutral-500">No stat columns. Tick some below.</p>}
            <ul className="space-y-1">
              {cols.map((key, i) => (
                <li
                  key={key}
                  draggable
                  onDragStart={() => setDragging(i)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragging !== null && dragging !== i) {
                      move(dragging, i);
                      setDragging(i);
                    }
                  }}
                  onDragEnd={() => setDragging(null)}
                  className={`flex cursor-grab items-center gap-2 rounded-md px-2 py-1 text-sm ${dragging === i ? "bg-sky-500/20" : "bg-white/5"}`}
                >
                  <span className="text-neutral-500" aria-hidden>
                    ⋮⋮
                  </span>
                  <span className="flex-1 truncate" title={byKey.get(key)?.title}>
                    {byKey.get(key)?.label ?? key}
                  </span>
                  <button onClick={() => move(i, i - 1)} disabled={i === 0} className="px-1 pointer-coarse:px-2.5 text-neutral-400 hover:text-white disabled:opacity-30" aria-label="Move up">
                    ↑
                  </button>
                  <button
                    onClick={() => move(i, i + 1)}
                    disabled={i === cols.length - 1}
                    className="px-1 pointer-coarse:px-2.5 text-neutral-400 hover:text-white disabled:opacity-30"
                    aria-label="Move down"
                  >
                    ↓
                  </button>
                  <button onClick={() => toggle(key)} className="px-1 pointer-coarse:px-2.5 text-neutral-400 hover:text-red-300" aria-label="Remove">
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="overflow-y-auto p-3">
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Find a stat…"
              className="mb-2 w-full rounded-md border border-white/15 bg-neutral-950 px-2 py-1 text-sm outline-none focus:border-sky-400"
            />
            {groups.map(([group, list]) => (
              <div key={group} className="mb-2">
                <div className="mb-1 text-xs uppercase tracking-wider text-neutral-500">{group}</div>
                {list.map((s) => (
                  <label key={s.key} className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-sm hover:bg-white/5" title={s.title}>
                    <input type="checkbox" checked={cols.includes(s.key)} onChange={() => toggle(s.key)} />
                    <span className="flex-1">{s.label}</span>
                    {!s.sortable && <span className="text-[10px] text-neutral-500">no sort</span>}
                  </label>
                ))}
              </div>
            ))}
            {groups.length === 0 && <p className="text-sm text-neutral-500">No stat matches “{filter}”.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
