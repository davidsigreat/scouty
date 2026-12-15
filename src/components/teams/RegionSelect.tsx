"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { RegionPick } from "@/components/Pick";
import { countryOf, REGIONS, WHOLE, type Region } from "@/lib/regions/list";

const options = (list: Region[]) => list.map((r) => ({ value: r.slug, label: r.name }));
const COUNTRIES = options([...WHOLE, ...REGIONS.filter((r) => !r.state)]);

/** Country and state filter for the FRC and FTC top lists. */
export function RegionSelect({ value }: { value: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const country = countryOf(value);
  return (
    <div className="grid grid-cols-2 gap-3 sm:flex sm:items-end">
      <RegionPick
        country={country}
        state={value === country ? "" : value}
        countries={COUNTRIES}
        states={options(REGIONS.filter((r) => r.state && countryOf(r.slug) === country))}
        onChange={(slug) => start(() => router.push(slug ? `/teams?region=${slug}` : "/teams", { scroll: false }))}
      />
      {pending && <span className="self-end pb-1.5 text-sm text-neutral-500">Loading…</span>}
    </div>
  );
}
