import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { EventsBrowser, type EventRow } from "@/components/EventsBrowser";
import { attempt, DataError, ProgramBadge, Skeleton } from "@/components/ui";
import { ftcEvents } from "@/lib/ftcscout";
import { place, spaced } from "@/lib/format";
import { currentSeasons, FTC_FIRST_SEASON, ftcSeasonLabel } from "@/lib/seasons";

export const metadata: Metadata = { title: "FTC events" };

const HIDDEN_TYPES = new Set(["VolunteerSignup", "Workshop"]);

async function Content({ searchParams }: PageProps<"/ftc/events">) {
  const sp = await searchParams;
  const { ftc: current, today } = await currentSeasons();
  const season = Number(sp.season) || current;

  const res = await attempt(ftcEvents(season));
  const rows: EventRow[] = (res.data ?? [])
    .filter((e) => !HIDDEN_TYPES.has(e.type))
    .sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name))
    .map((e) => ({
      href: `/ftc/event/${e.season}/${e.code}`,
      name: e.name,
      start: e.start,
      end: e.end,
      where: place(e.city, e.state, e.country),
      tag: spaced(e.type) + (e.remote ? " (remote)" : ""),
    }));

  const seasons = Array.from({ length: current - FTC_FIRST_SEASON + 1 }, (_, i) => current - i);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <ProgramBadge program="ftc" />
        <h1 className="text-2xl font-bold">FTC events · {ftcSeasonLabel(season)}</h1>
      </div>
      <nav className="flex flex-wrap gap-1.5">
        {seasons.map((s) => (
          <Link
            key={s}
            href={`/ftc/events?season=${s}`}
            className={`rounded-md px-2.5 py-1 text-sm ${
              s === season ? "bg-orange-500/20 text-orange-200" : "bg-white/5 text-neutral-300 hover:bg-white/10"
            }`}
          >
            {ftcSeasonLabel(s)}
          </Link>
        ))}
      </nav>
      {res.error ? <DataError error={res.error} /> : <EventsBrowser rows={rows} today={today} isCurrent={season === current} />}
    </div>
  );
}

export default function Page(props: PageProps<"/ftc/events">) {
  return (
    <Suspense fallback={<Skeleton lines={14} />}>
      <Content {...props} />
    </Suspense>
  );
}
