import Link from "next/link";
import { Suspense } from "react";
import { EventTypeBadge } from "@/components/EventTypeBadge";
import { TeamAvatar } from "@/components/TeamAvatar";
import { attempt, Card, DataError, Empty, LiveBadge, ProgramBadge, Skeleton, TeamLink } from "@/components/ui";
import { allianceAward } from "@/lib/event/awards";
import { loadFrcEvent } from "@/lib/event/frc";
import { loadFtcEvent } from "@/lib/event/ftc";
import type { EventRow } from "@/lib/events/list";
import { dateRange, fmt } from "@/lib/format";
import type { Region } from "@/lib/regions/list";
import { regionEvents, regionTeams } from "@/lib/regions/load";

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
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{region.name}</h1>
        <p className="text-sm text-neutral-400">Top teams, upcoming events and recent winners in FRC and FTC.</p>
      </header>
      <div className="grid gap-5 *:min-w-0 lg:grid-cols-2">
        {(["frc", "ftc"] as const).map((p) => (
          <div key={p} className="space-y-5">
            <Suspense fallback={<Skeleton lines={10} />}>
              <Teams region={region} program={p} />
            </Suspense>
            <Suspense fallback={<Skeleton lines={8} />}>
              <Events region={region} program={p} />
            </Suspense>
          </div>
        ))}
      </div>
    </div>
  );
}

async function Teams({ region, program }: { region: Region; program: Program }) {
  const res = await attempt(regionTeams(region, program));
  const filter = region[program];
  const title = (
    <span className="flex items-center gap-2">
      <ProgramBadge program={program} /> Top teams {res.data?.season}
    </span>
  );
  return (
    <Card
      title={title}
      action={
        filter && (
          <Link href={`/${program}/teams?country=${filter.country}${filter.state ? `&state=${filter.state}` : ""}`} className="whitespace-nowrap text-xs text-sky-300 hover:underline">
            {res.data?.total ? `All ${res.data.total} teams →` : "All teams →"}
          </Link>
        )
      }
    >
      {res.error ? (
        <DataError error={res.error} />
      ) : !res.data?.rows.length ? (
        <Empty>{res.data ? `No ${program.toUpperCase()} results here this season.` : `There's no ${program.toUpperCase()} team list for this region.`}</Empty>
      ) : (
        <>
          <ol className="divide-y divide-white/5 text-sm">
            {res.data.rows.map((t, i) => (
              <li key={t.n} className="flex items-center gap-2 py-1.5">
                <span className="w-5 shrink-0 text-right tabular-nums text-neutral-500">{i + 1}</span>
                <TeamAvatar program={program} number={t.n} />
                <span className="min-w-0 flex-1 truncate">
                  <TeamLink program={program} number={t.n} /> <span className="text-neutral-300">{t.name}</span>
                  {t.city && <span className="text-neutral-500"> · {t.city}</span>}
                </span>
                {t.record && <span className="hidden tabular-nums text-neutral-400 sm:inline">{t.record}</span>}
                <span className="w-12 shrink-0 text-right font-semibold tabular-nums">{fmt(t.value)}</span>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-neutral-500">
            {program === "frc" ? "By EPA from Statbotics." : "By best npOPR at an event in this FTC region, from FTCScout."}
          </p>
        </>
      )}
    </Card>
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
          <li key={r.href} className="flex items-center gap-3 py-2">
            <EventTypeBadge kind={r.kind} />
            <div className="min-w-0 flex-1">
              <Link href={r.href} className="block truncate font-medium text-neutral-100 hover:text-sky-300">
                {r.name}
              </Link>
              <div className="truncate text-xs text-neutral-500">
                {program ? (
                  <Suspense fallback="…">
                    <Winners row={r} program={program} />
                  </Suspense>
                ) : (
                  r.where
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
  const ev = (await attempt(program === "frc" ? loadFrcEvent(code) : loadFtcEvent(Number(season), code))).data;
  if (!ev) return row.where;
  const teams = [...new Set(ev.awards.filter((a) => allianceAward(a.name) === "winner").flatMap((a) => a.recipients.flatMap((x) => (x.team ? [x.team] : []))))];
  if (teams.length && teams.length <= 5) {
    return (
      <>
        Won by{" "}
        {teams.map((t, i) => (
          <span key={t}>
            {i > 0 && ", "}
            <TeamLink program={program} number={t} />
          </span>
        ))}
      </>
    );
  }
  const first = ev.rankings[0];
  if (first && ev.rankings.length > 1) {
    return (
      <>
        Ranked 1st: <TeamLink program={program} number={first.team} />
      </>
    );
  }
  return ev.matches.some((m) => m.redScore !== null) ? row.where : "No scores posted yet";
}
