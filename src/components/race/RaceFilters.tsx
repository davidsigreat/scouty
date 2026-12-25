"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Select } from "@/components/Pick";
import { raceHref } from "@/lib/race/href";

/** Season and group for the race to Worlds. Each choice goes to a new address, so it can be shared. */
export function RaceFilters({ season, seasons, group, groups }: { season: number; seasons: number[]; group: string; groups: { key: string; title: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (s: number, g: string) => start(() => router.push(raceHref(s, g), { scroll: false }));
  return (
    <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end">
      <Select label="Teams" value={group} onChange={(v) => go(season, v)}>
        {groups.map((g) => (
          <option key={g.key} value={g.key}>
            {g.title}
          </option>
        ))}
      </Select>
      <Select label="Season" value={String(season)} onChange={(v) => go(Number(v), group)}>
        {seasons.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </Select>
      <span aria-live="polite" className="self-end pb-1.5 text-sm text-neutral-500 empty:hidden">
        {pending ? "Loading…" : ""}
      </span>
    </div>
  );
}
