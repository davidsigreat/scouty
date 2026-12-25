import { Suspense } from "react";
import type { Metadata } from "next";
import { EventFilterBar } from "@/components/EventFilterBar";
import { EventsBrowser } from "@/components/EventsBrowser";
import { ProgramPicker } from "@/components/ProgramPicker";
import { attempt, DataError, Skeleton } from "@/components/ui";
import { defaultEventSeason, eventQueryString, parseEventFilters, type EventFilters } from "@/lib/events/filters";
import { eventsView } from "@/lib/events/list";
import { currentSeasons, FTC_FIRST_SEASON, ftcSeasonLabel } from "@/lib/seasons";

export const metadata: Metadata = { title: "FRC and FTC events", description: "Every FIRST Robotics Competition and FIRST Tech Challenge event of the season, by week, type, region and date, with results and rankings." };

async function Content({ searchParams }: PageProps<"/events">) {
  const sp = await searchParams;
  const f = parseEventFilters((k) => (typeof sp[k] === "string" ? (sp[k] as string) : null));
  const now = await currentSeasons();
  const current = defaultEventSeason(f.program, now);
  const season = f.season || current;
  const label = (s: number) => (f.program === "frc" ? `${s + 1} (${ftcSeasonLabel(s)})` : ftcSeasonLabel(s));
  // From the FTC season, which in the fall is FRC's next one: its events are announced by then.
  const seasons = Array.from({ length: 12 }, (_, i) => now.ftc - i).filter((s) => f.program !== "ftc" || s >= FTC_FIRST_SEASON);
  if (!seasons.includes(season)) seasons.push(season);

  // FRC and FTC have different types.
  const href = (program: EventFilters["program"]) => `/events?${eventQueryString({ ...f, program, type: program ? "" : f.type, by: program ? f.by : "" })}`;
  const res = await attempt(eventsView(f));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">
          {f.program ? `${f.program.toUpperCase()} events` : "Events"} · {ftcSeasonLabel(season)}
        </h1>
        <ProgramPicker value={f.program} hrefs={{ all: href(""), frc: href("frc"), ftc: href("ftc") }} />
      </div>
      <EventFilterBar f={f} season={season} current={current} seasons={seasons.map((s) => ({ value: s, label: label(s) }))} options={res.data?.options ?? { types: [], countries: [], states: [] }} />
      {res.error ? (
        <DataError error={res.error} />
      ) : (
        <>
          {res.data.failed.map((p) => (
            <p key={p} role="status" className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
              {p.toUpperCase()} events couldn&apos;t load right now, so they&apos;re missing from this list.
            </p>
          ))}
          <EventsBrowser
            key={eventQueryString(f)}
            f={f}
            today={res.data.today}
            total={res.data.total}
            groups={res.data.groups}
            openGroup={res.data.openGroup}
            openPage={res.data.openPage}
            flat={res.data.flat}
          />
        </>
      )}
    </div>
  );
}

export default function Page(props: PageProps<"/events">) {
  return (
    <Suspense fallback={<Skeleton lines={14} />}>
      <Content {...props} />
    </Suspense>
  );
}
