import { FollowTeamCalendar } from "@/components/AddToCalendar";
import { BigFlags } from "@/components/Place";
import { splitPlace } from "@/lib/flags/place";
import { WorldsStar } from "@/components/worlds/WorldsStar";
import { WorldsBadge } from "@/components/worlds/WorldsBadge";
import { RaceBadge } from "@/components/race/RaceBadge";
import { WinBanners } from "@/components/teams/WinBanners";
import { StarButton } from "@/components/teams/StarButton";
import { HistoryCard } from "@/components/teams/HistoryCard";
import { PercentileKey, Tinted } from "@/components/Percentile";
import { seasonQuery, sharing } from "@/lib/og";
import { tierOf } from "@/lib/percentile";
import { teamDescription } from "@/lib/teams/describe";
import { frcCutoffs } from "@/lib/teams/frc";
import { teamSummary } from "@/lib/teams/summary";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { TeamAvatar } from "@/components/TeamAvatar";
import { TeamEventCard } from "@/components/event/TeamEventCard";
import {
  attempt,
  Card,
  DataError,
  Empty,
  LiveBadge,
  ProgramBadge,
  RecordStat,
  Skeleton,
  Stat,
} from "@/components/ui";
import { loadFrcEvent } from "@/lib/event/frc";
import { frcTeam } from "@/lib/frc-first";
import {
  tbaTeamEvents,
  tbaTeamEventStatuses,
  tbaTeamYears,
} from "@/lib/tba";
import { sbTeamYear } from "@/lib/statbotics";
import { STATBOTICS_SITE } from "@/lib/statbotics-site";
import { dateRange, fmt, isLive, place, stripTags } from "@/lib/format";
import { seasonIn, teamNumberIn } from "@/lib/address";
import { Facts } from "@/components/Facts";
import { teamFacts } from "@/lib/jsonld";
import { currentSeasons, FRC_FIRST_SEASON } from "@/lib/seasons";

type Props = PageProps<"/frc/team/[number]">;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { number: raw } = await params;
  const number = teamNumberIn(raw);
  const team = number && (await attempt(frcTeam(number))).data;
  if (!team) return { title: `FRC ${raw}` };
  const title = `FRC ${number} ${team.nickname}`;
  const asked = (await searchParams).year;
  // The page loads all of this too, so it costs no extra requests.
  const { frc: current } = await currentSeasons();
  const years = (await attempt(tbaTeamYears(number))).data ?? [];
  const year = seasonIn(asked, FRC_FIRST_SEASON, current + 1) ?? ([...years].sort((a, b) => b - a).find((y) => y <= current) || current);
  const summary = (await attempt(teamSummary("frc", number, year))).data;
  return {
    title,
    description: teamDescription(place(team.city, team.state_prov, team.country), summary),
    ...sharing(`/og/team/frc/${number}${seasonQuery(asked)}`, title),
  };
}

async function TeamContent({ params, searchParams }: Props) {
  const { number: raw } = await params;
  const number = teamNumberIn(raw);
  if (!number) notFound();

  const sp = await searchParams;
  const { frc: current, today } = await currentSeasons();

  const teamRes = await attempt(frcTeam(number));
  if (teamRes.error) return <DataError error={teamRes.error} />;
  const team = teamRes.data;
  if (!team) notFound();

  const years = ((await attempt(tbaTeamYears(number))).data ?? []).sort(
    (a, b) => b - a,
  );
  const year = seasonIn(sp.year, FRC_FIRST_SEASON, current + 1) ?? (years.find((y) => y <= current) || current);

  const [eventsRes, statusesRes] = await Promise.all([
    attempt(tbaTeamEvents(number, year)),
    attempt(tbaTeamEventStatuses(number, year)),
  ]);
  const events = [...(eventsRes.data ?? [])].sort((a, b) =>
    a.start_date.localeCompare(b.start_date),
  );
  const statuses = statusesRes.data ?? {};

  const where = splitPlace(place(team.city, team.state_prov, team.country));

  return (
    <div className="space-y-5">
      <Facts of={(site) => teamFacts(site, { program: "frc", number, name: team.nickname, location: place(team.city, team.state_prov, team.country), website: team.website })} />
      <header className="flex items-start gap-4">
        <TeamAvatar key={year} program="frc" number={number} year={year < current ? year : undefined} size={56} alt={`FRC ${number} ${team.nickname} logo`} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-sm text-neutral-400">
            <ProgramBadge program="frc" /> Team {team.team_number}
          </div>
          <h1 className="text-2xl font-bold sm:text-3xl">
            <WorldsStar program="frc" season={year} team={number} />
            {team.nickname}
          </h1>
          <div className="my-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <BigFlags flags={where.flags} />
            <div className="min-w-0 flex-1 basis-40">
              <p className="text-neutral-400">{[where.text, team.rookie_year && `Rookie ${team.rookie_year}`].filter(Boolean).join(" · ")}</p>
              {team.school_name && <p className="break-words text-sm text-neutral-500">{team.school_name}</p>}
            </div>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-3 text-sm pointer-coarse:mt-0">
            {year >= current && <FollowTeamCalendar page={`/frc/team/${number}`} />}
            {team.website && (
              <a
                href={team.website}
                target="_blank"
                rel="noreferrer"
                className="tap text-sky-300 hover:underline"
              >
                Website ↗
              </a>
            )}
            <a
              href={`https://www.thebluealliance.com/team/${number}/${year}`}
              target="_blank"
              rel="noreferrer"
              className="tap text-neutral-400 hover:underline"
            >
              TBA ↗
            </a>
            <a
              href={`${STATBOTICS_SITE}/team/${number}`}
              target="_blank"
              rel="noreferrer"
              className="tap text-neutral-400 hover:underline"
            >
              Statbotics ↗
            </a>
          </div>
          <Suspense fallback={null}>
            <WorldsBadge program="frc" season={year} team={number} />
          </Suspense>
          {year === current && (
            <Suspense fallback={null}>
              <RaceBadge season={year} team={number} />
            </Suspense>
          )}
        </div>
        <StarButton program="frc" number={number} />
      </header>

      {years.length > 0 && (
        <nav className="flex flex-wrap gap-1.5 max-sm:grid max-sm:grid-cols-6">
          {years.slice(0, 12).map((y) => (
            <Link
              key={y}
              href={`/frc/team/${number}?year=${y}`}
              className={`tap fill-phone rounded-md px-2.5 py-1 text-sm max-sm:px-1 ${
                y === year
                  ? "bg-sky-500/20 text-sky-200"
                  : "bg-white/5 text-neutral-300 hover:bg-white/10"
              }`}
            >
              {y}
            </Link>
          ))}
        </nav>
      )}

      <Suspense
        fallback={
          <Card title={`${year} — Record and EPA (Statbotics)`}>
            <Skeleton lines={2} />
          </Card>
        }
      >
        <EpaCard number={number} year={year} upcoming={year >= current} before={years.find((y) => y < year)} />
      </Suspense>

      <Suspense fallback={null}>
        <WinBanners team={number} events={events.map((e) => loadFrcEvent(e.key))} />
      </Suspense>

      {year >= 2002 && <HistoryCard program="frc" team={number} season={year} seasonLabel={String(year)} />}

      {eventsRes.error ? (
        <DataError error={eventsRes.error} />
      ) : events.length ? (
        <div className="space-y-4">
          {events.map((e) => (
            <Suspense
              key={e.key}
              fallback={<EventCardSkeleton name={e.name} />}
            >
              <FrcTeamEvent
                eventKey={e.key}
                name={e.name}
                team={number}
                status={statuses[e.key]?.overall_status_str}
                today={today}
                start={e.start_date}
                end={e.end_date}
              />
            </Suspense>
          ))}
        </div>
      ) : (
        <Card title="Events">
          <Empty>No events in {year}.</Empty>
        </Card>
      )}
    </div>
  );
}

function EventCardSkeleton({ name }: { name: string }) {
  return (
    <section className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <p className="mb-3 font-bold text-neutral-300">{name}</p>
      <Skeleton lines={4} />
    </section>
  );
}

async function FrcTeamEvent({
  eventKey,
  name,
  team,
  status,
  today,
  start,
  end,
}: {
  eventKey: string;
  name: string;
  team: number;
  status?: string | null;
  today: string;
  start: string;
  end: string;
}) {
  const res = await attempt(loadFrcEvent(eventKey));
  if (!res.data) {
    return (
      <section className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-sm">
        <Link
          href={`/frc/event/${eventKey}`}
          className="font-bold text-sky-300 hover:underline"
        >
          {name}
        </Link>{" "}
        {isLive(start, end, today) && <LiveBadge />}
        <p className="text-neutral-400">{dateRange(start, end)}</p>
        {res.error && (
          <p className="mt-1 text-neutral-500">
            Couldn&apos;t load this event&apos;s matches.
          </p>
        )}
      </section>
    );
  }
  return (
    <TeamEventCard
      ev={res.data}
      team={team}
      status={status ? stripTags(status) : undefined}
    />
  );
}

/** Loaded separately so a slow or down Statbotics never delays the rest of the page. */
async function EpaCard({ number, year, upcoming, before }: { number: number; year: number; /** The season is still on or ahead. */ upcoming: boolean; /** The team's season before this one. */ before?: number }) {
  const [epa, cutoffs] = await Promise.all([sbTeamYear(number, year), frcCutoffs(year).catch(() => null)]);
  // Before a team plays, its EPA is only a starting guess.
  const unplayed = epa?.record && epa.record.wins + epa.record.losses + epa.record.ties === 0;
  const tint = (key: string, v: number | null) => <Tinted tier={tierOf(v, cutoffs?.[key])} v={v}>{fmt(v)}</Tinted>;
  return (
    <Card title={`${year} — Record and EPA (Statbotics)`} action={<Link href="/about#epa" className="text-xs text-sky-300 hover:underline">What is EPA?</Link>}>
      {unplayed ? (
        <p className="text-sm text-neutral-400">
          No official matches in {year}
          {upcoming && " yet"}.{" "}
          {upcoming && before && (
            <Link href={`/frc/team/${number}?year=${before}`} className="text-sky-300 hover:underline">
              See {before}
            </Link>
          )}
        </p>
      ) : epa && epa.total !== null ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <RecordStat record={epa.record} />
          <Stat
            label="Total EPA"
            value={tint("epa", epa.total)}
            sub={
              epa.rank
                ? `#${epa.rank}${epa.teamCount ? ` of ${epa.teamCount}` : ""} worldwide`
                : undefined
            }
          />
          <Stat label="Auto" value={tint("auto", epa.auto)} />
          <Stat label="Teleop" value={tint("teleop", epa.teleop)} />
          <Stat label="Endgame" value={tint("endgame", epa.endgame)} />
          {cutoffs?.epa && (
            <div className="col-span-full pt-1">
              <PercentileKey note={`among all ${year} teams`} />
            </div>
          )}
        </div>
      ) : (
        <Empty>
          EPA isn&apos;t available right now (Statbotics may be down, or the
          team has no matches this season).
        </Empty>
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
