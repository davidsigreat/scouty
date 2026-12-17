"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Pick, RegionPick, Select } from "@/components/Pick";
import { eventQueryString, STATUSES, type EventFilters, type Option } from "@/lib/events/filters";
import { countryOf } from "@/lib/regions/list";

/** The events list's search box and dropdowns. Each change goes to a new address, so a filtered list can be shared. */
export function EventFilterBar({
  f,
  season,
  current,
  seasons,
  options,
}: {
  f: EventFilters;
  season: number;
  /** The season shown when the address doesn't name one. */
  current: number;
  seasons: { value: number; label: string }[];
  options: { types: Option[]; countries: Option[]; states: Option[] };
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [input, setInput] = useState(f.q);
  /** The search last sent, so only typing starts a new one. */
  const asked = useRef(f.q);

  const go = (patch: Partial<EventFilters>, how: "push" | "replace" = "push") => {
    const next = { ...f, q: input.trim(), ...patch };
    asked.current = next.q;
    start(() => router[how](`/events?${eventQueryString(next)}`, { scroll: false }));
  };

  // Search after typing pauses.
  useEffect(() => {
    if (input.trim() === asked.current) return;
    const t = setTimeout(() => go({}, "replace"), 350);
    return () => clearTimeout(t);
  });

  // Back, Forward and links can change the search too; show the one in use.
  useEffect(() => {
    if (pending || f.q === asked.current) return;
    asked.current = f.q;
    setInput(f.q);
  }, [f.q, pending]);

  const country = countryOf(f.region);
  const any = f.type || f.region || f.status || f.q;
  return (
    <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end">
      <label className="col-span-2 flex min-w-0 flex-col gap-1 text-xs text-neutral-400 sm:w-56">
        Search
        <input
          type="search"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Name, code or city…"
          className="rounded-md border border-white/10 bg-neutral-900 px-2.5 py-1.5 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-sky-400 focus:outline-none"
        />
      </label>
      <Select label="Season" value={String(season)} onChange={(v) => go({ season: Number(v) === current ? 0 : Number(v) })}>
        {seasons.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </Select>
      <Pick label="Status" all="Any time" value={f.status} options={STATUSES} onChange={(v) => go({ status: v as EventFilters["status"] })} />
      <Pick label="Type" all="All types" value={f.type} options={options.types} onChange={(type) => go({ type })} />
      <RegionPick
        country={country}
        state={f.region === country ? "" : f.region}
        countries={options.countries}
        states={options.states}
        onChange={(region) => go({ region })}
      />
      {any && (
        <button
          onClick={() => {
            setInput("");
            go({ type: "", region: "", status: "", q: "" });
          }}
          className="self-end rounded-md px-2 py-1.5 text-left text-sm text-neutral-400 hover:bg-white/5 hover:text-neutral-100"
        >
          Clear filters
        </button>
      )}
      <span aria-live="polite" className="self-end pb-1.5 text-sm text-neutral-500 empty:hidden">
        {pending ? "Loading…" : ""}
      </span>
    </div>
  );
}
