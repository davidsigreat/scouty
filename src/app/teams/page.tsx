import Link from "@/components/Link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { ProgramPicker } from "@/components/ProgramPicker";
import { RegionSelect } from "@/components/teams/RegionSelect";
import { TeamFilters } from "@/components/teams/TeamFilters";
import { TeamTable } from "@/components/teams/TeamTable";
import { TopTeams } from "@/components/teams/TopTeams";
import { Card, DataError, Empty, Skeleton } from "@/components/ui";
import { regionByFilter, teamListHref, teamRegionBySlug, type Region } from "@/lib/regions/list";
import { ftcSeasonLabel } from "@/lib/seasons";
import { STATBOTICS_SITE } from "@/lib/statbotics-site";
import { FRC_COUNTRIES, FRC_DISTRICTS, FRC_STATES, FTC_COUNTRIES, FTC_SUBREGIONS, listQueryString, parseListQuery, type ListQuery } from "@/lib/teams/filters";
import { frcTeamsPage } from "@/lib/teams/frc";
import { ftcTeamsPage } from "@/lib/teams/ftc";
import { packPage } from "@/lib/teams/pack";

export const metadata: Metadata = { title: "FRC and FTC team rankings", description: "FIRST Robotics teams ranked: FRC by EPA and FTC by OPR, by season, state and country." };

const LINK = "text-sky-300 hover:underline";

async function Content({ searchParams }: PageProps<"/teams">) {
  const sp = await searchParams;
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : null);
  const q = parseListQuery(get);
  return q.program ? <ProgramTeams program={q.program} asked={q} /> : <BothTeams region={teamRegionBySlug(get("region") ?? "")} />;
}

/** EPA and OPR can't be compared, so FRC and FTC are ranked side by side rather than in one list. */
function BothTeams({ region }: { region: Region | null }) {
  return (
    <div className="space-y-5">
      <Header program="" region={region} title={region ? `Teams · ${region.name}` : "Teams"}>
        The strongest teams in each program. FRC is ranked by <Link href="/about#epa" className={LINK}>EPA</Link> and FTC by{" "}
        <Link href="/about#opr" className={LINK}>OPR</Link>. Those numbers can&apos;t be compared with each other, so each program has its own list. Pick FRC or
        FTC for every team, more stats and more filters.
      </Header>
      <RegionSelect value={region?.slug ?? ""} />
      <div className="grid gap-5 *:min-w-0 lg:grid-cols-2">
        {(["frc", "ftc"] as const).map((p) => (
          <Suspense key={`${p}:${region?.slug}`} fallback={<Skeleton lines={14} />}>
            <TopTeams region={region} program={p} top={25} />
          </Suspense>
        ))}
      </div>
    </div>
  );
}

async function ProgramTeams({ program, asked }: { program: "frc" | "ftc"; asked: ListQuery }) {
  const frc = program === "frc";
  const res = frc ? { ...(await frcTeamsPage(asked, 0)), region: "All" } : await ftcTeamsPage(asked, 0);
  const { season, seasons, region, sort, catalog, page } = res;
  // A stat from another season's game can't be sorted by here; use the sort that was applied.
  const q = { ...asked, sort: asked.sort && sort };
  const label = (s: number) => (frc ? String(s) : ftcSeasonLabel(s));

  return (
    <div className="space-y-5">
      <Header program={program} region={regionByFilter(program, q.country, q.state)} season={q.season} title={`${program.toUpperCase()} teams · ${label(season)}`}>
        {frc ? (
          <>
            Every team that played in {season}, ranked by{" "}
            <a href={STATBOTICS_SITE} target="_blank" rel="noreferrer" className="underline hover:text-neutral-200">
              Statbotics
            </a>{" "}
            EPA. Filter by country, state or district; click a column to sort, or pick your own columns. More teams load as you scroll.
          </>
        ) : (
          <>
            Teams ranked by their best event of the {label(season)} season (OPR from{" "}
            <a href="https://ftcscout.org" target="_blank" rel="noreferrer" className="underline hover:text-neutral-200">
              FTCScout
            </a>
            ). Filter by where the event was held; click a column to sort, or pick your own columns. More teams load as you scroll.
          </>
        )}
      </Header>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <Link href={`/${program}/compare?season=${season}`} className={LINK}>
          Compare teams over the season →
        </Link>
        <Link href={`/${program}/match-prediction`} className={LINK}>
          Match prediction →
        </Link>
        <Link href={frc ? "/about#epa" : "/about#opr"} className={LINK}>
          What is {frc ? "EPA" : "OPR"}?
        </Link>
      </p>
      <Card>
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <TeamFilters
              q={q}
              season={season}
              seasons={seasons.map((y) => ({ value: y, label: label(y) }))}
              countries={frc ? FRC_COUNTRIES : FTC_COUNTRIES}
              states={frc ? FRC_STATES : FTC_SUBREGIONS}
              districts={frc ? FRC_DISTRICTS : undefined}
              stateLabel={frc ? undefined : "State / region"}
            />
            {frc && page.total !== null && <span className="text-sm text-neutral-400 max-sm:py-2.5">{page.total.toLocaleString("en-US")} teams</span>}
          </div>
          {!region ? (
            <Empty>Pick a province to see Canadian teams.</Empty>
          ) : page.error ? (
            <DataError error={{ kind: "upstream", message: page.error }} />
          ) : (
            <TeamTable key={listQueryString(q, {}, false)} program={program} season={season} catalog={catalog} q={q} initial={packPage(page)} />
          )}
        </div>
      </Card>
    </div>
  );
}

/** Switching program keeps the region, and the season if one was picked. */
function Header({ program, region, season = 0, title, children }: { program: "" | "frc" | "ftc"; region: Region | null; season?: number; title: string; children: React.ReactNode }) {
  // FTC 2025–26 and FRC 2026 are the same school year.
  const frcSeason = season && program === "ftc" ? season + 1 : season;
  const ftcSeason = season && program === "frc" ? season - 1 : season;
  return (
    <header className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
        <ProgramPicker
          value={program}
          hrefs={{ all: region ? `/teams?region=${region.slug}` : "/teams", frc: teamListHref(region, "frc", frcSeason), ftc: teamListHref(region, "ftc", ftcSeason) }}
        />
      </div>
      <p className="max-w-3xl text-sm text-neutral-400">{children}</p>
    </header>
  );
}

export default function Page(props: PageProps<"/teams">) {
  return (
    <Suspense fallback={<Skeleton lines={14} />}>
      <Content {...props} />
    </Suspense>
  );
}
