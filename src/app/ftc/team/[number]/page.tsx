import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { attempt, Card, DataError, Empty, LiveBadge, ProgramBadge, Skeleton, Stat, Table, Td, Th } from "@/components/ui";
import { ftcTeam } from "@/lib/ftcscout";
import { dateRange, fmt, place, spaced } from "@/lib/format";
import { currentSeasons, FTC_FIRST_SEASON, ftcSeasonLabel } from "@/lib/seasons";

type Props = PageProps<"/ftc/team/[number]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { number } = await params;
  return { title: `FTC ${number}` };
}

async function TeamContent({ params, searchParams }: Props) {
  const { number: raw } = await params;
  const number = Number(raw);
  if (!Number.isInteger(number) || number <= 0) notFound();

  const sp = await searchParams;
  const { ftc: current } = await currentSeasons();
  const season = Number(sp.season) || current;

  const res = await attempt(ftcTeam(number, season));
  if (res.error) return <DataError error={res.error} />;
  const team = res.data;
  if (!team) notFound();

  const seasons = [...new Set([current, ...team.activeSeasons])]
    .filter((s) => s >= FTC_FIRST_SEASON && s <= current)
    .sort((a, b) => b - a);
  const qs = team.quickStats;
  const events = [...team.events].sort((a, b) => a.event.start.localeCompare(b.event.start));
  const eventNames = new Map(team.events.map((e) => [e.eventCode, e.event.name]));

  return (
    <div className="space-y-5">
      <header className="flex items-start gap-4">
        {team.avatar && (
          // eslint-disable-next-line @next/next/no-img-element -- tiny avatar from FTCScout's CDN
          <img src={team.avatar} alt="" width={56} height={56} className="rounded-lg bg-white/10 [image-rendering:pixelated]" />
        )}
        <div>
          <div className="flex items-center gap-2 text-sm text-neutral-400">
            <ProgramBadge program="ftc" /> Team {team.number}
          </div>
          <h1 className="text-2xl font-bold sm:text-3xl">{team.name}</h1>
          <p className="text-neutral-400">
            {place(team.location.city, team.location.state, team.location.country)}
            {team.schoolName ? ` · ${team.schoolName}` : ""}
            {team.rookieYear ? ` · Rookie ${team.rookieYear}` : ""}
          </p>
          <div className="mt-1 flex gap-3 text-sm">
            {team.website && (
              <a href={team.website} target="_blank" rel="noreferrer" className="text-sky-300 hover:underline">
                Website ↗
              </a>
            )}
            <a href={`https://ftcscout.org/teams/${team.number}`} target="_blank" rel="noreferrer" className="text-neutral-400 hover:underline">
              FTCScout ↗
            </a>
            <Link href={`/frc/team/${team.number}`} className="text-neutral-400 hover:underline">
              FRC {team.number} →
            </Link>
          </div>
        </div>
      </header>

      <nav className="flex flex-wrap gap-1.5">
        {seasons.map((s) => (
          <Link
            key={s}
            href={`/ftc/team/${number}?season=${s}`}
            className={`rounded-md px-2.5 py-1 text-sm ${
              s === season ? "bg-orange-500/20 text-orange-200" : "bg-white/5 text-neutral-300 hover:bg-white/10"
            }`}
          >
            {ftcSeasonLabel(s)}
          </Link>
        ))}
      </nav>

      <Card title={`Season ${ftcSeasonLabel(season)} — best OPR (non-penalty)`}>
        {qs ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Total npOPR" value={fmt(qs.tot.value)} sub={`#${qs.tot.rank} of ${qs.count} worldwide`} />
            <Stat label="Auto" value={fmt(qs.auto.value)} sub={`#${qs.auto.rank}`} />
            <Stat label="TeleOp" value={fmt(qs.dc.value)} sub={`#${qs.dc.rank}`} />
            <Stat label="Events" value={team.events.length} />
          </div>
        ) : (
          <Empty>No match data for this season yet.</Empty>
        )}
      </Card>

      <Card title="Events">
        {events.length ? (
          <Table>
            <thead>
              <tr>
                <Th>Event</Th>
                <Th>Date</Th>
                <Th right>Rank</Th>
                <Th right>W-L-T</Th>
                <Th right>RP</Th>
                <Th right>npOPR</Th>
              </tr>
            </thead>
            <tbody>
              {events.map(({ eventCode, event, stats }) => (
                <tr key={eventCode} className="hover:bg-white/[0.03]">
                  <Td>
                    <Link href={`/ftc/event/${season}/${eventCode}`} className="text-sky-300 hover:underline">
                      {event.name}
                    </Link>{" "}
                    {event.ongoing && <LiveBadge />}
                    <div className="text-xs text-neutral-500">{spaced(event.type)}</div>
                  </Td>
                  <Td className="text-neutral-400">{dateRange(event.start, event.end)}</Td>
                  <Td right className="font-semibold">{stats?.rank ?? "—"}</Td>
                  <Td right>{stats ? `${stats.wins}-${stats.losses}-${stats.ties}` : "—"}</Td>
                  <Td right>{fmt(stats?.rp, 2)}</Td>
                  <Td right>{fmt(stats?.opr.totalPointsNp)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty>No events this season yet.</Empty>
        )}
      </Card>

      {team.awards.length > 0 && (
        <Card title="Awards">
          <ul className="space-y-1 text-sm">
            {team.awards.map((a, i) => (
              <li key={i}>
                {spaced(a.type)}
                {a.placement > 1 ? ` #${a.placement}` : ""}{" "}
                <span className="text-neutral-500">— {eventNames.get(a.eventCode) ?? a.eventCode}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<Skeleton lines={10} />}>
      <TeamContent {...props} />
    </Suspense>
  );
}
