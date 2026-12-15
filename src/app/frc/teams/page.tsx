import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { TeamFilters } from "@/components/teams/TeamFilters";
import { TeamTable } from "@/components/teams/TeamTable";
import { Card, DataError, ProgramBadge, Skeleton } from "@/components/ui";
import { FRC_COUNTRIES, FRC_DISTRICTS, FRC_STATES, listQueryString, parseListQuery } from "@/lib/teams/filters";
import { frcTeamsPage } from "@/lib/teams/frc";
import { STATBOTICS_SITE } from "@/lib/statbotics-site";

export const metadata: Metadata = { title: "FRC teams" };

async function Content({ searchParams }: PageProps<"/frc/teams">) {
  const sp = await searchParams;
  const asked = parseListQuery((k) => (typeof sp[k] === "string" ? (sp[k] as string) : null));
  const { season, seasons, sort, catalog, page } = await frcTeamsPage(asked, 0);
  // A stat from another season's game can't be sorted by here; use the sort that was applied.
  const q = { ...asked, sort: asked.sort && sort };

  return (
    <div className="space-y-5">
      <header>
        <div className="flex items-center gap-2 text-sm text-neutral-400">
          <ProgramBadge program="frc" /> {season} season
        </div>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">FRC teams</h1>
        <p className="text-sm text-neutral-400">
          Every team that played in {season}, ranked by{" "}
          <a href={STATBOTICS_SITE} target="_blank" rel="noreferrer" className="underline hover:text-neutral-200">
            Statbotics
          </a>{" "}
          EPA. Filter by country, state or district; click a column to sort, or pick your own columns. More teams load as you scroll.
        </p>
        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <Link href={`/frc/compare?season=${season}`} className="text-sky-300 hover:underline">
            Compare teams over the season →
          </Link>
          <Link href="/frc/match-prep" className="text-sky-300 hover:underline">
            Match prep →
          </Link>
          <Link href="/about#epa" className="text-sky-300 hover:underline">
            What is EPA?
          </Link>
        </p>
      </header>
      <Card>
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <TeamFilters q={q} season={season} seasons={seasons.map((y) => ({ value: y, label: String(y) }))} countries={FRC_COUNTRIES} states={FRC_STATES} districts={FRC_DISTRICTS} />
            {page.total !== null && <span className="text-sm text-neutral-400">{page.total.toLocaleString()} teams</span>}
          </div>
          {page.error ? (
            <DataError error={{ kind: "upstream", message: page.error }} />
          ) : (
            <TeamTable key={listQueryString(q, {}, false)} program="frc" season={season} catalog={catalog} q={q} initial={page} />
          )}
        </div>
      </Card>
    </div>
  );
}

export default function Page(props: PageProps<"/frc/teams">) {
  return (
    <Suspense fallback={<Skeleton lines={14} />}>
      <Content {...props} />
    </Suspense>
  );
}
