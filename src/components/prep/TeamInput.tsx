"use client";

import { useEffect, useId, useState } from "react";
import type { Suggestion } from "@/lib/prep/suggest";

/** Suggestions already fetched, by "program:typed". */
const known = new Map<string, Suggestion[]>();
const warmed = new Set<string>();

/** A team number box that suggests teams as you type. Arrow keys and Enter choose one, Escape closes the list. */
export function TeamInput({
  program,
  value,
  taken,
  label,
  placeholder,
  onType,
  onPick,
}: {
  program: "frc" | "ftc";
  value: string;
  /** Numbers in the match's other boxes, which aren't suggested again. */
  taken: string[];
  label: string;
  placeholder: string;
  onType: (value: string) => void;
  onPick: (team: string) => void;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [found, setFound] = useState<{ q: string; teams: Suggestion[] }>({ q: "", teams: [] });
  const [active, setActive] = useState(-1);

  // Gets the server's team list ready before the first digit.
  useEffect(() => {
    if (warmed.has(program)) return;
    warmed.add(program);
    fetch(`/api/teams/${program}/suggest?q=1`).catch(() => {});
  }, [program]);

  useEffect(() => {
    if (!open || !value) return;
    const key = `${program}:${value}`;
    const stop = new AbortController();
    const t = setTimeout(
      async () => {
        let teams = known.get(key);
        if (!teams) {
          try {
            const res = await fetch(`/api/teams/${program}/suggest?q=${value}`, { signal: stop.signal });
            if (!res.ok) return; // typing the whole number still works
            teams = (await res.json()) as Suggestion[];
            known.set(key, teams);
          } catch {
            return;
          }
        }
        if (stop.signal.aborted) return;
        setFound({ q: value, teams });
        setActive(-1);
      },
      known.has(key) ? 0 : 100,
    );
    return () => {
      clearTimeout(t);
      stop.abort();
    };
  }, [open, program, value]);

  // While the next list loads, keep the ones that still fit.
  const teams = value && value.startsWith(found.q) && found.q ? found.teams.filter((t) => String(t.team).startsWith(value) && !taken.includes(String(t.team))) : [];
  const shown = open && teams.length > 0;
  const pick = (t: Suggestion) => {
    onPick(String(t.team));
    setOpen(false);
  };

  return (
    <div className="peer relative w-24 shrink-0 max-sm:w-full">
      <input
        value={value}
        onChange={(e) => {
          onType(e.target.value);
          setActive(-1);
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          if (!shown) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const step = e.key === "ArrowDown" ? 1 : -1;
            setActive((i) => (i < 0 && step < 0 ? teams.length - 1 : (i + step + teams.length) % teams.length));
          } else if (e.key === "Enter") {
            e.preventDefault();
            pick(teams[Math.max(0, active)]);
          }
        }}
        role="combobox"
        aria-expanded={shown}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={shown && active >= 0 ? `${listId}-${active}` : undefined}
        aria-label={label}
        autoComplete="off"
        inputMode="numeric"
        placeholder={placeholder}
        className="w-full rounded-md border border-white/15 bg-neutral-900 px-2 py-1.5 text-neutral-50 placeholder:text-neutral-500 focus:border-sky-400 focus:outline-none"
      />
      <ul
        id={listId}
        role="listbox"
        aria-label="Teams"
        hidden={!shown}
        className="absolute left-0 top-full z-[5] mt-1 w-64 max-w-[calc(100vw-5rem)] overflow-hidden rounded-lg border border-white/15 bg-neutral-900 py-1 shadow-xl shadow-black/50"
      >
        {shown &&
          teams.map((t, i) => (
            <li
              key={t.team}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // Keeps the box focused, so its blur doesn't close the list before the click lands.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(t)}
              className={`flex cursor-pointer items-center gap-2 px-3 py-1.5 pointer-coarse:min-h-10 ${i === active ? "bg-sky-500/25" : "hover:bg-white/10"}`}
            >
              <span className="shrink-0 font-semibold tabular-nums text-neutral-50">
                {value}
                <span className="text-sky-300">{String(t.team).slice(value.length)}</span>
              </span>
              <span className="truncate text-neutral-300">{t.name}</span>
            </li>
          ))}
      </ul>
    </div>
  );
}
