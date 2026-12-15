"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { listQueryString, type ListQuery, type Opt } from "@/lib/teams/filters";

/**
 * Season / country / state / district pickers. Each change navigates to a new URL, so the server loads just
 * the first page for the new filters (nothing is filtered in the browser).
 */
export function TeamFilters({
  q,
  season,
  seasons,
  countries,
  states,
  districts,
  stateLabel = "State / province",
  countryAll = "All countries",
}: {
  q: ListQuery;
  season: number;
  seasons: { value: number; label: string }[]; // newest first
  countries: Opt[];
  states: Record<string, Opt[]>;
  districts?: Opt[];
  stateLabel?: string;
  countryAll?: string | null; // null: a country must be picked
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (patch: Partial<ListQuery>) => {
    // The table changes the view without a server round trip, so read it from the address.
    const view = new URLSearchParams(window.location.search).get("view");
    const qs = listQueryString({ ...q, ...patch }, view ? { view } : {}, false);
    start(() => router.push(qs ? `?${qs}` : "?", { scroll: false }));
  };
  const stateOpts = states[q.country] ?? [];
  const select =
    "rounded-md border border-white/10 bg-neutral-900 px-2 py-1.5 text-sm text-neutral-100 focus:border-sky-400 focus:outline-none disabled:opacity-50";
  const active = q.country || q.state || q.district;

  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-xs text-neutral-400">
        Season
        <select
          value={season}
          onChange={(e) => go({ season: Number(e.target.value) === seasons[0].value ? 0 : Number(e.target.value) })}
          className={select}
        >
          {seasons.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs text-neutral-400">
        Country
        <select value={q.country} onChange={(e) => go({ country: e.target.value, state: "" })} className={`${select} max-w-56`}>
          <option value="">{countryAll ?? "Pick a country…"}</option>
          {countries.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      {stateOpts.length > 0 && (
        <label className="flex flex-col gap-1 text-xs text-neutral-400">
          {stateLabel}
          <select value={q.state} onChange={(e) => go({ state: e.target.value })} className={`${select} max-w-60`}>
            <option value="">{countryAll === null ? "Pick one…" : "All"}</option>
            {stateOpts.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {districts && (
        <label className="flex flex-col gap-1 text-xs text-neutral-400">
          District
          <select value={q.district} onChange={(e) => go({ district: e.target.value })} className={select}>
            <option value="">All districts</option>
            {districts.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {active && (
        <button
          onClick={() => go({ country: "", state: "", district: "" })}
          className="rounded-md px-2 py-1.5 text-sm text-neutral-400 hover:bg-white/5 hover:text-neutral-100"
        >
          Clear
        </button>
      )}
      {pending && <span className="pb-1.5 text-sm text-neutral-500">Loading…</span>}
    </div>
  );
}
