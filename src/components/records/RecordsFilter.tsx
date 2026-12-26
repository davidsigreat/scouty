"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Select } from "@/components/Pick";
import { recordsHref } from "@/lib/records/href";

/** The season to show records from. Each one has its own address, so it can be shared. */
export function RecordsFilter({ program, season, seasons }: { program: "frc" | "ftc"; season: number; seasons: { value: number; label: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="grid grid-cols-2 items-end gap-3 sm:flex">
      <Select label="Season" value={String(season)} onChange={(v) => start(() => router.push(recordsHref(program, Number(v)), { scroll: false }))}>
        {seasons.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </Select>
      <span aria-live="polite" className="pb-1.5 text-sm text-neutral-500 empty:hidden">
        {pending ? "Loading…" : ""}
      </span>
    </div>
  );
}
