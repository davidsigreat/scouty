import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "@/components/Link";
import { ProgramPicker } from "@/components/ProgramPicker";
import { RecordList } from "@/components/records/RecordList";
import { RecordsFilter } from "@/components/records/RecordsFilter";
import { attempt, Card, DataError, Empty, Skeleton, type Program } from "@/components/ui";
import { recordsHref } from "@/lib/records/href";
import { frcUpsets, loadRecords, recordSeasons } from "@/lib/records/load";
import { currentSeasons, ftcSeasonLabel } from "@/lib/seasons";

export const metadata: Metadata = {
  title: "FRC and FTC match records",
  description: "Each season's highest scores, highest combined scores, highest losing scores and biggest upsets in FRC and FTC.",
};

async function Content({ searchParams }: PageProps<"/records">) {
  const sp = await searchParams;
  const program: Program = sp.program === "frc" ? "frc" : "ftc";
  const seasons = await recordSeasons(program);
  const asked = seasons.find((s) => s === Number(sp.season));
  let season = asked ?? seasons[0];
  let res = await attempt(loadRecords(program, season));
  // Before a season's first match, open on the one before it.
  if (!asked && res.data && !res.data.highest.length && seasons[1]) {
    season = seasons[1];
    res = await attempt(loadRecords(program, season));
  }
  const label = (s: number) => (program === "frc" ? String(s) : ftcSeasonLabel(s));
  // FTC 2025–26 and FRC 2026 are the same school year.
  const other = (p: Program) => recordsHref(p, p === program ? season : p === "frc" ? season + 1 : season - 1);
  const r = res.data;

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold sm:text-3xl">
            {program.toUpperCase()} match records · {label(season)}
          </h1>
          <ProgramPicker value={program} hrefs={{ frc: other("frc"), ftc: other("ftc") }} />
        </div>
        <p className="max-w-3xl text-sm text-neutral-400">
          The season&apos;s standout matches at official events, from {program === "frc" ? "The Blue Alliance and Statbotics" : "FTCScout"}. The game changes every
          year, so scores from different seasons don&apos;t compare.
        </p>
      </header>
      <RecordsFilter program={program} season={season} seasons={seasons.map((s) => ({ value: s, label: label(s) }))} />
      {!r ? (
        res.error && <DataError error={res.error} />
      ) : !r.highest.length ? (
        <Card>
          <Empty>No scores for this season{season === seasons[0] ? " yet" : ""}.</Empty>
        </Card>
      ) : (
        <div className="grid gap-4 *:min-w-0 lg:grid-cols-2">
          <RecordList program={program} title="Highest scores" note="The most points by one alliance, without penalty points." rows={r.highest} />
          <RecordList program={program} title="Highest combined scores" note="The most points by both alliances together, without penalty points." rows={r.combined} />
          <RecordList program={program} title="Highest losing scores" note="The best final scores that still lost." rows={r.losing} />
          {program === "frc" && (
            <Suspense
              key={season}
              fallback={
                <Card title="Biggest upsets">
                  <Skeleton lines={10} />
                </Card>
              }
            >
              <Upsets season={season} />
            </Suspense>
          )}
        </div>
      )}
      {program === "ftc" && r && r.highest.length > 0 && (
        <p className="text-sm text-neutral-500">Upsets are only listed for FRC, because no source has win predictions for every FTC match.</p>
      )}
    </div>
  );
}

async function Upsets({ season }: { season: number }) {
  const { data, error } = await attempt(currentSeasons().then((now) => frcUpsets(season, season < now.frc)));
  if (error) {
    return (
      <Card title="Biggest upsets">
        <DataError error={error} />
      </Card>
    );
  }
  return (
    <div>
      <RecordList
        program="frc"
        title="Biggest upsets"
        note="The wins that looked least likely, with the winner's chance before the match by Statbotics. Matches where the favorite scored nothing are left out."
        rows={data}
      />
      <p className="mt-2 text-xs text-neutral-500">
        <Link href="/about#epa" className="hover:underline">
          Predictions come from EPA.
        </Link>
      </p>
    </div>
  );
}

export default function Page(props: PageProps<"/records">) {
  return (
    <Suspense fallback={<Skeleton lines={14} />}>
      <Content {...props} />
    </Suspense>
  );
}
