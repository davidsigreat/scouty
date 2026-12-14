import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { attempt, Card, DataError, Empty, LiveBadge, ProgramBadge, Skeleton, Stat, Table, Td, Th } from "@/components/ui";
import { tbaTeam, tbaTeamEvents, tbaTeamEventStatuses, tbaTeamYears } from "@/lib/tba";
import { sbTeamYear } from "@/lib/statbotics";
import { dateRange, fmt, isLive, place, stripTags } from "@/lib/format";
import { currentSeasons } from "@/lib/seasons";

type Props = PageProps<"/frc/team/[number]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { number } = await params;
  return { title: `FRC ${number}` };
}

async function TeamContent({ params, searchParams }: Props) {
  const { number: raw } = await params;
  const number = Number(raw);
  if (!Number.isInteger(number) || number <= 0) notFound();

  const sp = await searchParams;
  const { frc: current, today } = await currentSeasons();

  const teamRes = await attempt(tbaTeam(number));
  if (teamRes.error) return <DataError error={teamRes.error} />;
  const team = teamRes.data;
  if (!team) notFound();

  const years = ((await attempt(tbaTeamYears(number))).data ?? []).sort((a, b) => b - a);
  const year = Number(sp.year) || years.find((y) => y <= current) || current;

  const [eventsRes, statusesRes] = await Promise.all([
    attempt(tbaTeamEvents(number, year)),
    attempt(tbaTeamEventStatuses(number, year)),
  ]);
  const events = [...(eventsRes.data ?? [])].sort((a, b) => a.start_date.localeCompare(b.start_date));
  const statuses = statusesRes.data ?? {};

  return (
    <div className="space-y-5">
      <header>
        <div className="flex items-center gap-2 text-sm text-neutral-400">
          <ProgramBadge program="frc" /> Team {team.team_number}
        </div>
        <h1 className="text-2xl font-bold sm:text-3xl">{team.nickname}</h1>
        <p className="text-neutral-400">
          {place(team.city, team.state_prov, team.country)}
          {team.rookie_year ? ` · Rookie ${team.rookie_year}` : ""}
        </p>
        {team.school_name && <p className="text-sm text-neutral-500">{team.school_name}</p>}
        <div className="mt-1 flex gap-3 text-sm">
          {team.website && (
            <a href={team.website} target="_blank" rel="noreferrer" className="text-sky-300 hover:underline">
              Website ↗
            </a>
          )}
          <a href={`https://www.thebluealliance.com/team/${number}/${year}`} target="_blank" rel="noreferrer" className="text-neutral-400 hover:underline">
            TBA ↗
          </a>
          <a href={`https://www.statbotics.io/team/${number}`} target="_blank" rel="noreferrer" className="text-neutral-400 hover:underline">
            Statbotics ↗
          </a>
          <Link href={`/ftc/team/${number}`} className="text-neutral-400 hover:underline">
            FTC {number} →
          </Link>
        </div>
      </header>

      {years.length > 0 && (
        <nav className="flex flex-wrap gap-1.5">
          {years.slice(0, 12).map((y) => (
            <Link
              key={y}
              href={`/frc/team/${number}?year=${y}`}
              className={`rounded-md px-2.5 py-1 text-sm ${
                y === year ? "bg-sky-500/20 text-sky-200" : "bg-white/5 text-neutral-300 hover:bg-white/10"
              }`}
            >
              {y}
            </Link>
          ))}
        </nav>
      )}

      <Suspense fallback={<Card title={`${year} — EPA (Statbotics)`}><Skeleton lines={2} /></Card>}>
        <EpaCard number={number} year={year} />
      </Suspense>

      <Card title="Events">
        {eventsRes.error ? (
          <DataError error={eventsRes.error} />
        ) : events.length ? (
          <Table>
            <thead>
              <tr>
                <Th>Event</Th>
                <Th>Date</Th>
                <Th right>Rank</Th>
                <Th right>W-L-T</Th>
                <Th>Result</Th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => {
                const st = statuses[e.key];
                const r = st?.qual?.ranking;
                return (
                  <tr key={e.key} className="hover:bg-white/[0.03]">
                    <Td>
                      <Link href={`/frc/event/${e.key}`} className="text-sky-300 hover:underline">
                        {e.name}
                      </Link>{" "}
                      {isLive(e.start_date, e.end_date, today) && <LiveBadge />}
                    </Td>
                    <Td className="text-neutral-400">{dateRange(e.start_date, e.end_date)}</Td>
                    <Td right className="font-semibold">
                      {r ? `${r.rank}/${st?.qual?.num_teams}` : "—"}
                    </Td>
                    <Td right>{r?.record ? `${r.record.wins}-${r.record.losses}-${r.record.ties}` : "—"}</Td>
                    <Td className="max-w-md whitespace-normal text-xs text-neutral-400">
                      {st?.overall_status_str ? stripTags(st.overall_status_str) : ""}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : (
          <Empty>No events in {year}.</Empty>
        )}
      </Card>
    </div>
  );
}

/** Loaded separately so a slow or down Statbotics never delays the rest of the page. */
async function EpaCard({ number, year }: { number: number; year: number }) {
  const epa = await sbTeamYear(number, year);
  return (
    <Card title={`${year} — EPA (Statbotics)`}>
      {epa && epa.total !== null ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat
            label="Total EPA"
            value={fmt(epa.total)}
            sub={epa.rank ? `#${epa.rank}${epa.teamCount ? ` of ${epa.teamCount}` : ""} worldwide` : undefined}
          />
          <Stat label="Auto" value={fmt(epa.auto)} />
          <Stat label="Teleop" value={fmt(epa.teleop)} />
          <Stat label="Endgame" value={fmt(epa.endgame)} />
        </div>
      ) : (
        <Empty>EPA isn&apos;t available right now (Statbotics may be down, or the team has no matches this season).</Empty>
      )}
    </Card>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<Skeleton lines={10} />}>
      <TeamContent {...props} />
    </Suspense>
  );
}
