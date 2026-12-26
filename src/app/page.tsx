import { Place } from "@/components/Place";
import Link from "@/components/Link";
import { Suspense } from "react";
import { Facts } from "@/components/Facts";
import { siteFacts } from "@/lib/jsonld";
import { cacheLife } from "next/cache";
import { SearchBox } from "@/components/SearchBox";
import { MyTeams } from "@/components/teams/MyTeams";
import { EventTypeBadge } from "@/components/EventTypeBadge";
import { attempt, Card, DataError, Empty, LiveBadge, ProgramBadge, Skeleton, type DataErr } from "@/components/ui";
import { ftcEvents } from "@/lib/ftc-first";
import { tbaEvents } from "@/lib/tba";
import { currentSeasons, ftcSeasonLabel } from "@/lib/seasons";
import { frcEventSeason } from "@/lib/events/filters";
import { frcEventKind, ftcEventKind, type EventKind } from "@/lib/events/kind";
import { dateRange, place } from "@/lib/format";

const NON_COMPETITION = new Set(["Kickoff", "VolunteerSignup", "DemoExhibition", "Workshop"]);

type Row = { href: string; name: string; start: string; end: string; where: string; kind: EventKind };

async function homeData() {
  "use cache";
  const { frc, ftc, today } = await currentSeasons();

  const split = (rows: Row[]) => ({
    live: rows.filter((r) => r.start <= today && today <= r.end),
    upcoming: rows.filter((r) => r.start > today).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 8),
  });

  const ftcRes = await attempt(ftcEvents(ftc));
  const ftcRows: Row[] = (ftcRes.data ?? [])
    .filter((e) => !NON_COMPETITION.has(e.type) && !e.remote)
    .map((e) => ({
      href: `/ftc/event/${e.season}/${e.code}`,
      name: e.name,
      start: e.start,
      end: e.end,
      where: place(e.city, e.state, e.country),
      kind: ftcEventKind(e.type, e.name),
    }));

  // Next year's FRC events are announced in the fall, while the season is still this year's.
  const frcRes = await attempt(Promise.all([tbaEvents(frc), tbaEvents(frc + 1)]).then((years) => years.flat()));
  const frcRows: Row[] = (frcRes.data ?? []).map((e) => ({
    href: `/frc/event/${e.key}`,
    name: e.name,
    start: e.start_date,
    end: e.end_date,
    where: place(e.city, e.state_prov, e.country),
    kind: frcEventKind(e.event_type),
  }));

  const frcSplit = split(frcRows);
  const first = frcSplit.live[0] ?? frcSplit.upcoming[0];

  // The lists it reads are cached, and what's live only changes with the date. After an error, retry soon.
  if (ftcRes.error || frcRes.error) cacheLife("minutes");
  else cacheLife("hours");
  return {
    // The FRC year of the events shown.
    seasons: { frc: first ? Number(first.start.slice(0, 4)) : frc, ftc },
    ftc: { ...split(ftcRows), error: ftcRes.error },
    frc: { ...frcSplit, error: frcRes.error },
  };
}

function EventList({ rows, live }: { rows: Row[]; live?: boolean }) {
  return (
    <ul className="divide-y divide-white/5">
      {rows.map((r) => (
        <li key={r.href} className="relative flex items-center gap-3 py-2 hover:bg-white/[0.03]">
          <EventTypeBadge kind={r.kind} />
          <div className="min-w-0 flex-1">
            <Link href={r.href} title={r.where} className="clip-name font-medium text-neutral-100 hover:text-sky-300 after:absolute after:inset-0">
              {r.name}
            </Link>
            <div className="clip-name text-xs text-neutral-500">
              <Place>{r.where}</Place>
              {` · ${r.kind.label}`}
            </div>
          </div>
          <div className="shrink-0 text-right text-xs text-neutral-400">
            {live ? <LiveBadge /> : dateRange(r.start, r.end, false)}
          </div>
        </li>
      ))}
    </ul>
  );
}

function ProgramColumn({
  program,
  title,
  season,
  data,
}: {
  program: "frc" | "ftc";
  title: string;
  /** The season its full list opens on, as the events page counts them. */
  season: number;
  data: { live: Row[]; upcoming: Row[]; error: DataErr | null };
}) {
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <ProgramBadge program={program} /> {title}
        </span>
      }
      action={
        <Link href={`/events?program=${program}&season=${season}`} className="tap-text whitespace-nowrap text-xs text-sky-300 hover:underline">
          All events →<span className="sr-only"> for {program.toUpperCase()}</span>
        </Link>
      }
    >
      {data.error ? (
        <DataError error={data.error} />
      ) : (
        <div className="space-y-4">
          <div>
            <h3 className="mb-1 text-xs font-semibold text-neutral-300">Happening now ({data.live.length})</h3>
            {data.live.length ? <EventList rows={data.live.slice(0, 15)} live /> : <Empty>No events today.</Empty>}
          </div>
          <div>
            <h3 className="mb-1 text-xs font-semibold text-neutral-300">Coming up</h3>
            {data.upcoming.length ? <EventList rows={data.upcoming} /> : <Empty>Nothing scheduled yet.</Empty>}
          </div>
        </div>
      )}
    </Card>
  );
}

async function Events() {
  const d = await homeData();
  return (
    <div className="grid gap-4 *:min-w-0 md:grid-cols-2">
      <ProgramColumn program="frc" title={`FRC ${d.seasons.frc}`} season={frcEventSeason(d.seasons.frc)} data={d.frc} />
      <ProgramColumn program="ftc" title={`FTC ${ftcSeasonLabel(d.seasons.ftc)}`} season={d.seasons.ftc} data={d.ftc} />
    </div>
  );
}

export default function Home() {
  return (
    <div className="space-y-8">
      <Facts of={siteFacts} />
      <section className="mx-auto max-w-2xl pt-6 text-center">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">FRC & FTC stats, one place.</h1>
        <p className="mt-2 text-neutral-400">Rankings, results, OPR and EPA for every team and event.</p>
        <div className="mt-5">
          <SearchBox big />
        </div>
        <nav aria-label="Tools" className="mt-4 flex flex-wrap justify-center gap-2 text-sm max-sm:grid max-sm:grid-cols-2">
          {[
            ["/frc/match-prediction", "FRC match prediction"],
            ["/ftc/match-prediction", "FTC match prediction"],
            ["/frc/compare", "Compare FRC teams"],
            ["/ftc/compare", "Compare FTC teams"],
            ["/records", "Match records"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="tap fill-phone rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-neutral-200 hover:bg-white/10 max-sm:px-1.5 max-sm:last:col-span-2">
              {label}
            </Link>
          ))}
        </nav>
        <p className="mt-3 text-sm text-neutral-500">
          New here?{" "}
          <Link href="/about" className="text-sky-300 hover:underline">
            What FRC, FTC, OPR and EPA mean
          </Link>
        </p>
      </section>
      <MyTeams />
      <Suspense fallback={<Skeleton lines={10} />}>
        <Events />
      </Suspense>
    </div>
  );
}
