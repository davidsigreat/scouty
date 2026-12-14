import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { EventsBrowser, type EventRow } from "@/components/EventsBrowser";
import { attempt, DataError, ProgramBadge, Skeleton } from "@/components/ui";
import { tbaEvents } from "@/lib/tba";
import { place } from "@/lib/format";
import { currentSeasons } from "@/lib/seasons";

export const metadata: Metadata = { title: "FRC events" };

// TBA event_type codes (https://github.com/the-blue-alliance/the-blue-alliance/blob/main/src/backend/common/consts/event_type.py)
const EVENT_TYPES: Record<number, string> = {
  0: "Regional",
  1: "District",
  2: "District Championship",
  3: "Championship Division",
  4: "Championship Finals",
  5: "District Championship Division",
  6: "Festival of Champions",
  7: "Remote",
  99: "Offseason",
  100: "Preseason",
};

async function Content({ searchParams }: PageProps<"/frc/events">) {
  const sp = await searchParams;
  const { frc: current, today } = await currentSeasons();
  const year = Number(sp.year) || current;

  const res = await attempt(tbaEvents(year));
  const rows: EventRow[] = (res.data ?? [])
    .sort((a, b) => a.start_date.localeCompare(b.start_date) || a.name.localeCompare(b.name))
    .map((e) => ({
      href: `/frc/event/${e.key}`,
      name: e.name,
      start: e.start_date,
      end: e.end_date,
      where: place(e.city, e.state_prov, e.country),
      tag: EVENT_TYPES[e.event_type] ?? "Event",
    }));

  const years = Array.from({ length: 12 }, (_, i) => current - i);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <ProgramBadge program="frc" />
        <h1 className="text-2xl font-bold">FRC events · {year}</h1>
      </div>
      <nav className="flex flex-wrap gap-1.5">
        {years.map((y) => (
          <Link
            key={y}
            href={`/frc/events?year=${y}`}
            className={`rounded-md px-2.5 py-1 text-sm ${
              y === year ? "bg-sky-500/20 text-sky-200" : "bg-white/5 text-neutral-300 hover:bg-white/10"
            }`}
          >
            {y}
          </Link>
        ))}
      </nav>
      {res.error ? <DataError error={res.error} /> : <EventsBrowser rows={rows} today={today} isCurrent={year === current} />}
    </div>
  );
}

export default function Page(props: PageProps<"/frc/events">) {
  return (
    <Suspense fallback={<Skeleton lines={14} />}>
      <Content {...props} />
    </Suspense>
  );
}
