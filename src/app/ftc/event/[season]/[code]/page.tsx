import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { AutoRefresh } from "@/components/AutoRefresh";
import { MatchTable, type MatchRow } from "@/components/MatchTable";
import { attempt, Card, DataError, Empty, LiveBadge, ProgramBadge, Skeleton, Table, Td, TeamLink, Th } from "@/components/ui";
import { ftcEvent, ftcMatchLabel } from "@/lib/ftcscout";
import { dateRange, fmt, place, spaced } from "@/lib/format";
import { ftcSeasonLabel } from "@/lib/seasons";

type Props = PageProps<"/ftc/event/[season]/[code]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { season, code } = await params;
  const res = await attempt(ftcEvent(Number(season), code.toUpperCase()));
  return { title: res.data ? `${res.data.name} (FTC ${season})` : `FTC event ${code}` };
}

async function EventContent({ params }: Props) {
  const { season: s, code: rawCode } = await params;
  const season = Number(s);
  const code = rawCode.toUpperCase();
  if (!Number.isInteger(season)) notFound();

  const res = await attempt(ftcEvent(season, code));
  if (res.error) return <DataError error={res.error} />;
  const ev = res.data;
  if (!ev) notFound();

  const names = new Map(ev.teams.map((t) => [t.teamNumber, t.team.name]));
  const ranked = ev.teams
    .filter((t) => t.stats)
    .sort((a, b) => (a.stats!.rank ?? 999) - (b.stats!.rank ?? 999));
  const unranked = ev.teams.filter((t) => !t.stats).sort((a, b) => a.teamNumber - b.teamNumber);

  const matches: MatchRow[] = [...ev.matches]
    .sort((a, b) => a.id - b.id)
    .map((m) => {
      const side = (alliance: "Red" | "Blue") =>
        m.teams
          .filter((t) => t.alliance === alliance)
          .sort((a, b) => a.station.localeCompare(b.station))
          .map((t) => t.teamNumber);
      return {
        key: String(m.id),
        label: ftcMatchLabel(m),
        playoff: m.tournamentLevel !== "Quals",
        red: side("Red"),
        blue: side("Blue"),
        redScore: m.scores?.red.totalPoints ?? null,
        blueScore: m.scores?.blue.totalPoints ?? null,
      };
    });

  return (
    <div className="space-y-5">
      <header>
        <div className="flex flex-wrap items-center gap-2 text-sm text-neutral-400">
          <ProgramBadge program="ftc" />
          <Link href={`/ftc/events?season=${season}`} className="hover:underline">
            {ftcSeasonLabel(season)}
          </Link>
          <span>· {spaced(ev.type)}</span>
          {ev.ongoing && <LiveBadge />}
        </div>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{ev.name}</h1>
        <p className="text-neutral-400">
          {dateRange(ev.start, ev.end)} · {place(ev.location.venue, ev.location.city, ev.location.state, ev.location.country)}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
          {ev.liveStreamURL && (
            <a href={ev.liveStreamURL} target="_blank" rel="noreferrer" className="text-sky-300 hover:underline">
              Watch stream ↗
            </a>
          )}
          <a
            href={`https://ftcscout.org/events/${season}/${code}/matches`}
            target="_blank"
            rel="noreferrer"
            className="text-neutral-400 hover:underline"
          >
            FTCScout ↗
          </a>
          <a
            href={`https://ftc-events.firstinspires.org/${season}/${code}`}
            target="_blank"
            rel="noreferrer"
            className="text-neutral-400 hover:underline"
          >
            FIRST ↗
          </a>
          {ev.ongoing && <AutoRefresh seconds={60} />}
        </div>
      </header>

      <Card title="Rankings">
        {ranked.length ? (
          <Table>
            <thead>
              <tr>
                <Th right>#</Th>
                <Th>Team</Th>
                <Th right>W-L-T</Th>
                <Th right>RP</Th>
                <Th right>npOPR</Th>
                <Th right>Auto OPR</Th>
                <Th right>TeleOp OPR</Th>
                <Th right>Avg (np)</Th>
              </tr>
            </thead>
            <tbody>
              {ranked.map(({ teamNumber, team, stats }) => (
                <tr key={teamNumber} className="hover:bg-white/[0.03]">
                  <Td right className="font-semibold">{stats!.rank}</Td>
                  <Td>
                    <TeamLink program="ftc" number={teamNumber} />{" "}
                    <span className="text-neutral-400">{team.name}</span>
                  </Td>
                  <Td right>
                    {stats!.wins}-{stats!.losses}-{stats!.ties}
                  </Td>
                  <Td right>{fmt(stats!.rp, 2)}</Td>
                  <Td right className="font-semibold">{fmt(stats!.opr.totalPointsNp)}</Td>
                  <Td right>{fmt(stats!.opr.autoPoints)}</Td>
                  <Td right>{fmt(stats!.opr.dcPoints)}</Td>
                  <Td right>{fmt(stats!.avg.totalPointsNp)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty>No rankings yet.</Empty>
        )}
        {unranked.length > 0 && (
          <div className="mt-4">
            <h3 className="mb-1 text-xs font-semibold text-neutral-300">
              {ranked.length ? "Not ranked" : "Teams"} ({unranked.length})
            </h3>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {unranked.map((t) => (
                <span key={t.teamNumber}>
                  <TeamLink program="ftc" number={t.teamNumber} />{" "}
                  <span className="text-neutral-400">{t.team.name}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </Card>

      <Card title="Matches">
        <MatchTable program="ftc" matches={matches} names={Object.fromEntries(names)} />
      </Card>

      {ev.awards.length > 0 && (
        <Card title="Awards">
          <ul className="grid gap-1 text-sm sm:grid-cols-2">
            {[...ev.awards]
              .sort((a, b) => a.type.localeCompare(b.type) || a.placement - b.placement)
              .map((a) => (
                <li key={`${a.type}-${a.placement}-${a.teamNumber}`}>
                  <span className="text-neutral-400">
                    {spaced(a.type)}
                    {a.placement > 1 ? ` #${a.placement}` : ""}:
                  </span>{" "}
                  <TeamLink program="ftc" number={a.teamNumber} /> {names.get(a.teamNumber)}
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
    <Suspense fallback={<Skeleton lines={12} />}>
      <EventContent {...props} />
    </Suspense>
  );
}
