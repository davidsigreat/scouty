import { Suspense } from "react";
import Link from "@/components/Link";
import type { Metadata } from "next";
import { ProgramPicker } from "@/components/ProgramPicker";
import { attempt, DataError, Skeleton, Stat } from "@/components/ui";
import { WorldsFilters } from "@/components/worlds/WorldsFilters";
import { WorldsList } from "@/components/worlds/WorldsList";
import { dateRange } from "@/lib/format";
import { raceHref } from "@/lib/race/href";
import { RACE_FIRST } from "@/lib/race/rules";
import { teamRegionBySlug } from "@/lib/regions/list";
import { currentSeasons, ftcSeasonLabel } from "@/lib/seasons";
import { teamsIn, worldsIn, worldsPage, worldsRegions, type Program } from "@/lib/worlds/build";
import { worldsHref } from "@/lib/worlds/href";
import { loadWorlds, worldsSeasons } from "@/lib/worlds/load";

export const metadata: Metadata = {
  title: "Who's going to Worlds",
  description: "The FRC and FTC teams that have earned a spot at the FIRST Championship, where they earned it, and the spots still open.",
};

async function Content({ searchParams }: PageProps<"/worlds">) {
  const sp = await searchParams;
  const program: Program = sp.program === "frc" ? "frc" : "ftc";
  const { today } = await currentSeasons();
  const seasons = await worldsSeasons(program);
  const season = seasons.includes(Number(sp.season)) ? Number(sp.season) : seasons[0];
  const region = teamRegionBySlug(typeof sp.region === "string" ? sp.region : "");
  const label = (s: number) => (program === "frc" ? String(s) : ftcSeasonLabel(s));

  const res = await attempt(loadWorlds(program, season));
  const list = res.data && worldsIn(res.data, region);
  const groups = list?.groups ?? [];
  const over = Boolean(list?.worlds && list.worlds.slice(0, 10) <= today);
  const open = groups.filter((g) => g.progress === "open");
  const openSpots = open.reduce((n, g) => n + (g.spots ?? 0), 0);

  // FTC 2025–26 and FRC 2026 are the same school year.
  const other = (p: Program) => worldsHref(p, p === program ? season : p === "frc" ? season + 1 : season - 1, region?.slug);

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold sm:text-3xl">
            {program.toUpperCase()} Worlds · {label(season)}
          </h1>
          <ProgramPicker value={program} hrefs={{ frc: other("frc"), ftc: other("ftc") }} />
        </div>
        <p className="max-w-3xl text-sm text-neutral-400">{about(program, season, Boolean(list?.checked))}</p>
        {program === "frc" && season >= RACE_FIRST && (
          <Link href={raceHref(season)} className="tap inline-block text-sm text-sky-300 hover:underline">
            Race to Worlds: points and the line →
          </Link>
        )}
      </header>
      <WorldsFilters program={program} season={season} seasons={seasons.map((s) => ({ value: s, label: label(s) }))} region={region?.slug ?? ""} regions={res.data ? worldsRegions(res.data) : []} />
      {res.error ? (
        <DataError error={res.error} />
      ) : !list ? null : (
        <>
          <div className="grid grid-cols-2 gap-2 max-sm:[&>:last-child:nth-child(odd)]:col-span-2 sm:grid-cols-3">
            <Stat label={list.checked ? "Teams at Worlds" : "Teams with a spot"} value={teamsIn(groups)} />
            {openSpots > 0 && <Stat label="Spots still to be won" value={openSpots} sub={`at ${open.length} ${open.length === 1 ? "event" : "events"}`} />}
            {list.worlds && <Stat label={over ? "Worlds started" : "Worlds starts"} value={dateRange(list.worlds, list.worlds)} />}
          </div>
          <WorldsList
            key={`${program}:${season}:${region?.slug}`}
            program={program}
            season={season}
            region={region?.slug ?? ""}
            regionName={region?.name ?? ""}
            today={today}
            initial={worldsPage(list, today)}
            empty={`No teams${region ? ` from ${region.name}` : ""} have earned a spot yet.`}
          />
        </>
      )}
    </div>
  );
}

function about(program: Program, season: number, checked: boolean): string {
  if (program === "frc") {
    return "Regional teams get in by winning a spot at a regional, or by points through the weekly regional pool. District teams get in through their district. Qualifications and declines come from The Blue Alliance.";
  }
  if (season < 2025) return "Every team that advanced to Worlds, the event it advanced from, and how, from FIRST.";
  const rule = "Each region's championship has a set number of Worlds spots, which go to its top teams by advancement points. The # is a team's place in that order.";
  return checked
    ? `${rule} FIRST doesn't publish declines, so this is checked against the teams that were at Worlds.`
    : `${rule} FIRST doesn't publish declines, so a team listed here may have passed its spot to the next team in line.`;
}

export default function Page(props: PageProps<"/worlds">) {
  return (
    <Suspense fallback={<Skeleton lines={14} />}>
      <Content {...props} />
    </Suspense>
  );
}
