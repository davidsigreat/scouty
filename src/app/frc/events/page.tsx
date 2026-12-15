import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { EventsBrowser } from "@/components/EventsBrowser";
import { initialEventsView } from "@/lib/events/list";
import { attempt, DataError, ProgramBadge, Skeleton } from "@/components/ui";
import { currentSeasons } from "@/lib/seasons";

export const metadata: Metadata = { title: "FRC events" };


async function Content({ searchParams }: PageProps<"/frc/events">) {
  const sp = await searchParams;
  const { frc: current, today } = await currentSeasons();
  const year = Number(sp.year) || current;

  const isCurrent = year === current;
  const res = await attempt(initialEventsView("frc", year, today, isCurrent));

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
      {res.error ? <DataError error={res.error} /> : <EventsBrowser key={year} program="frc" season={year} today={today} {...res.data!} />}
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
