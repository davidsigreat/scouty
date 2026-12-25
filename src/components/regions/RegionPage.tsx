import { BigFlags, Place } from "@/components/Place";
import { flagsOf } from "@/lib/flags/place";
import { io } from "next/cache";
import Link from "@/components/Link";
import { Suspense } from "react";
import { EventTypeBadge } from "@/components/EventTypeBadge";
import { TopTeams } from "@/components/teams/TopTeams";
import { RegionWorlds } from "@/components/worlds/RegionWorlds";
import { attempt, Card, DataError, Empty, LiveBadge, ProgramBadge, Skeleton, TeamLink } from "@/components/ui";
import { allianceAward } from "@/lib/event/awards";
import { loadFrcEvent } from "@/lib/event/frc";
import { loadFtcEvent } from "@/lib/event/ftc";
import type { EventRow } from "@/lib/events/list";
import { dateRange } from "@/lib/format";
import type { Region } from "@/lib/regions/list";
import { regionEvents } from "@/lib/regions/load";

type Program = "frc" | "ftc";

/** A region's FRC and FTC side by side: strongest teams, coming events and latest winners. */
export function RegionPage({ region }: { region: Region }) {
  return (
    <div className="space-y-5">
      <header>
        <p className="text-sm text-neutral-400">
          <Link href="/regions" className="hover:underline">
            Regions
          </Link>
        </p>
        <div className="my-2 flex items-center gap-3">
          <BigFlags flags={flagsOf(region.countries[0], region.state) ?? []} />
          <h1 className="text-2xl font-bold sm:text-3xl">{region.name}</h1>
        </div>
        <p className="text-sm text-neutral-400">Top teams, upcoming events, recent winners and Worlds spots in FRC and FTC.</p>
      </header>
      <div className="grid gap-5 *:min-w-0 lg:grid-cols-2">
        {(["frc", "ftc"] as const).map((p) => (
          <div key={p} className="space-y-5">
            <Suspense fallback={<Skeleton lines={10} />}>
              <TopTeams region={region} program={p} />
            </Suspense>
            <Suspense fallback={<Skeleton lines={8} />}>
              <Events region={region} program={p} />
            </Suspense>
            <Suspense fallback={<Skeleton lines={4} />}>
              <RegionWorlds region={region} program={p} />
            </Suspense>
          </div>
        ))}
      </div>
    </div>
  );
}

async function Events({ region, program }: { region: Region; program: Program }) {
  const res = await attempt(regionEvents(region, program));
  if (res.error) return <DataError error={res.error} />;
  const { live, upcoming, upcomingCount, recent } = res.data;
  const P = program.toUpperCase();
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <ProgramBadge program={program} /> Events
        </span>
      }
      action={
        <Link href={`/events?program=${program}&region=${region.slug}`} className="tap-text whitespace-nowrap text-xs text-sky-300 hover:underline">
          All events →<span className="sr-only"> for {program.toUpperCase()}</span>
        </Link>
      }
    >
      <div className="space-y-4">
        {live.length > 0 && <EventGroup title="Happening now" rows={live} live />}
        <EventGroup
          title={`Coming up${upcomingCount > upcoming.length ? ` (next ${upcoming.length} of ${upcomingCount})` : ""}`}
          rows={upcoming}
          empty={`No upcoming ${P} events listed here yet.`}
        />
        <EventGroup title="Recent results" rows={recent} program={program} empty={`No finished ${P} events here this season.`} />
      </div>
    </Card>
  );
}

function EventGroup({ title, rows, live, program, empty }: { title: string; rows: EventRow[]; live?: boolean; /** Set to show each event's winners. */ program?: Program; empty?: string }) {
  return (
    <div>
      <h3 className="mb-1 text-xs font-semibold text-neutral-300">{title}</h3>
      {rows.length === 0 && <Empty>{empty}</Empty>}
      <ul className="divide-y divide-white/5">
        {rows.map((r) => (
          <li key={r.href} className="relative flex items-center gap-3 py-2 hover:bg-white/[0.03]">
            <EventTypeBadge kind={r.kind} />
            <div className="min-w-0 flex-1">
              <Link href={r.href} title={r.where} className="clip-name font-medium text-neutral-100 hover:text-sky-300 after:absolute after:inset-0">
                {r.name}
              </Link>
              <div className="clip-name text-xs text-neutral-500">
                {program ? (
                  <Suspense fallback="…">
                    <Winners row={r} program={program} />
                  </Suspense>
                ) : (
                  <Place>{r.where}</Place>
                )}
              </div>
            </div>
            <div className="shrink-0 text-right text-xs text-neutral-400">{live ? <LiveBadge /> : dateRange(r.start, r.end, false)}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}

async function Winners({ row, program }: { row: EventRow; program: Program }) {
  const [season, code] = row.href.split("/").slice(-2);
  const { data: ev, error } = await attempt(program === "frc" ? loadFrcEvent(code) : loadFtcEvent(Number(season), code));
  if (error) await io(); // don't save the page without its winners
  if (!ev) return <Place>{row.where}</Place>;
  const teams = [...new Set(ev.awards.filter((a) => allianceAward(a.name) === "winner").flatMap((a) => a.recipients.flatMap((x) => (x.team ? [x.team] : []))))];
  if (teams.length && teams.length <= 5) {
    return (
      <>
        Won by{" "}
        {teams.map((t, i) => (
          <span key={t}>
            {i > 0 && ", "}
            <TeamLink program={program} number={t} className="relative z-[1] text-sky-300" />
          </span>
        ))}
      </>
    );
  }
  const first = ev.rankings[0];
  if (first && ev.rankings.length > 1) {
    return (
      <>
        Ranked 1st: <TeamLink program={program} number={first.team} className="relative z-[1] text-sky-300" />
      </>
    );
  }
  return ev.matches.some((m) => m.redScore !== null) ? <Place>{row.where}</Place> : "No scores posted yet";
}
