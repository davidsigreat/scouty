import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { TeamFilters } from "@/components/teams/TeamFilters";
import { TeamTable } from "@/components/teams/TeamTable";
import { Card, DataError, Empty, ProgramBadge, Skeleton } from "@/components/ui";
import { FTC_COUNTRIES, FTC_SUBREGIONS, listQueryString, parseListQuery } from "@/lib/teams/filters";
import { ftcTeamsPage } from "@/lib/teams/ftc";
import { ftcSeasonLabel } from "@/lib/seasons";

export const metadata: Metadata = { title: "FTC teams" };

async function Content({ searchParams }: PageProps<"/ftc/teams">) {
  const sp = await searchParams;
  const asked = parseListQuery((k) => (typeof sp[k] === "string" ? (sp[k] as string) : null));
  const { season, seasons, region, sort, catalog, page } = await ftcTeamsPage(asked, 0);
  // A stat from another season's game can't be sorted by here; use the sort that was applied.
  const q = { ...asked, sort: asked.sort && sort };

  return (
    <div className="space-y-5">
      <header>
        <div className="flex items-center gap-2 text-sm text-neutral-400">
          <ProgramBadge program="ftc" /> {ftcSeasonLabel(season)} season
        </div>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">FTC teams</h1>
        <p className="text-sm text-neutral-400">
          Teams ranked by their best event of the {ftcSeasonLabel(season)} season (OPR from{" "}
          <a href="https://ftcscout.org" target="_blank" rel="noreferrer" className="underline hover:text-neutral-200">
            FTCScout
          </a>
          ). Filter by where the event was held; click a column to sort, or pick your own columns. More teams load as you scroll.
        </p>
        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <Link href={`/ftc/compare?season=${season}`} className="text-sky-300 hover:underline">
            Compare teams over the season →
          </Link>
          <Link href="/ftc/match-prep" className="text-sky-300 hover:underline">
            Match prep →
          </Link>
          <Link href="/about#opr" className="text-sky-300 hover:underline">
            What is OPR?
          </Link>
        </p>
      </header>
      <Card>
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <TeamFilters q={q} season={season} seasons={seasons.map((y) => ({ value: y, label: ftcSeasonLabel(y) }))} countries={FTC_COUNTRIES} states={FTC_SUBREGIONS} stateLabel="State / region" />
          </div>
          {!region ? (
            <Empty>Pick a province to see Canadian teams.</Empty>
          ) : page.error ? (
            <DataError error={{ kind: "upstream", message: page.error }} />
          ) : (
            <TeamTable key={listQueryString(q, {}, false)} program="ftc" season={season} catalog={catalog} q={q} initial={page} />
          )}
        </div>
      </Card>
    </div>
  );
}

export default function Page(props: PageProps<"/ftc/teams">) {
  return (
    <Suspense fallback={<Skeleton lines={14} />}>
      <Content {...props} />
    </Suspense>
  );
}
