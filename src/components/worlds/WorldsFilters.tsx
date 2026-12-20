"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { RegionPick, Select } from "@/components/Pick";
import { countryOf } from "@/lib/regions/list";
import { worldsHref } from "@/lib/worlds/href";

type Option = { value: string; label: string; count: number };

/** Season and region for the Worlds list. Each change goes to a new address, so a filtered list can be shared. */
export function WorldsFilters({ program, season, seasons, region, regions }: { program: "frc" | "ftc"; season: number; seasons: { value: number; label: string }[]; region: string; regions: Option[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (s: number, r: string) => start(() => router.push(worldsHref(program, s, r), { scroll: false }));
  const country = countryOf(region);
  return (
    <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end">
      <Select label="Season" value={String(season)} onChange={(v) => go(Number(v), region)}>
        {seasons.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </Select>
      <RegionPick
        country={country}
        state={region === country ? "" : region}
        countries={regions.filter((r) => countryOf(r.value) === r.value)}
        states={regions.filter((r) => r.value !== country && countryOf(r.value) === country)}
        onChange={(r) => go(season, r)}
      />
      <span aria-live="polite" className="self-end pb-1.5 text-sm text-neutral-500 empty:hidden">
        {pending ? "Loading…" : ""}
      </span>
    </div>
  );
}
