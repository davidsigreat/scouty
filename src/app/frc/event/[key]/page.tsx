import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { AutoRefresh } from "@/components/AutoRefresh";
import { MatchTable, type MatchRow } from "@/components/MatchTable";
import { attempt, Card, DataError, Empty, LiveBadge, ProgramBadge, Skeleton, Table, Td, TeamLink, Th } from "@/components/ui";
import {
  sortMatches,
  tbaEvent,
  tbaEventMatches,
  tbaEventOprs,
  tbaEventRankings,
  tbaEventTeams,
  tbaMatchLabel,
  teamNumberFromKey,
} from "@/lib/tba";
import { sbEventEpas } from "@/lib/statbotics";
import { dateRange, fmt, isLive, place } from "@/lib/format";
import { currentSeasons } from "@/lib/seasons";

type Props = PageProps<"/frc/event/[key]">;

const EVENT_KEY = /^\d{4}[a-z0-9]+$/;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { key } = await params;
  return { title: `FRC ${key}` };
}

async function EventContent({ params }: Props) {
  const { key: raw } = await params;
  const key = raw.toLowerCase();
  if (!EVENT_KEY.test(key)) notFound();

  const evRes = await attempt(tbaEvent(key));
  if (evRes.error) return <DataError error={evRes.error} />;
  const ev = evRes.data;
  if (!ev) notFound();

  const [{ today }, teamsRes, matchesRes, rankingsRes, oprsRes, epas] = await Promise.all([
    currentSeasons(),
    attempt(tbaEventTeams(key)),
    attempt(tbaEventMatches(key)),
    attempt(tbaEventRankings(key)),
    attempt(tbaEventOprs(key)),
    sbEventEpas(key),
  ]);
  const live = isLive(ev.start_date, ev.end_date, today);

  const names = new Map((teamsRes.data ?? []).map((t) => [t.team_number, t.nickname]));
  const oprs = oprsRes.data?.oprs ?? {};
  const rankings = rankingsRes.data?.rankings ?? [];
  const firstSort = rankingsRes.data?.sort_order_info?.[0];

  const matches: MatchRow[] = sortMatches(matchesRes.data ?? []).map((m) => ({
    key: m.key,
    label: tbaMatchLabel(m),
    playoff: m.comp_level !== "qm",
    red: m.alliances.red.team_keys.map(teamNumberFromKey),
    blue: m.alliances.blue.team_keys.map(teamNumberFromKey),
    redScore: m.alliances.red.score >= 0 ? m.alliances.red.score : null,
    blueScore: m.alliances.blue.score >= 0 ? m.alliances.blue.score : null,
  }));

  const rankedTeams = new Set(rankings.map((r) => teamNumberFromKey(r.team_key)));
  const unranked = [...names.keys()].filter((n) => !rankedTeams.has(n)).sort((a, b) => a - b);

  return (
    <div className="space-y-5">
      <header>
        <div className="flex flex-wrap items-center gap-2 text-sm text-neutral-400">
          <ProgramBadge program="frc" />
          <Link href={`/frc/events?year=${ev.year}`} className="hover:underline">
            {ev.year}
          </Link>
          <span>
            · {ev.event_type_string}
            {ev.week !== null ? ` · Week ${ev.week + 1}` : ""}
          </span>
          {live && <LiveBadge />}
        </div>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{ev.name}</h1>
        <p className="text-neutral-400">
          {dateRange(ev.start_date, ev.end_date)} · {place(ev.location_name, ev.city, ev.state_prov, ev.country)}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
          {ev.webcasts
            .filter((w) => w.type === "twitch" || w.type === "youtube")
            .slice(0, 2)
            .map((w) => (
              <a
                key={w.channel}
                href={w.type === "twitch" ? `https://twitch.tv/${w.channel}` : `https://youtube.com/watch?v=${w.channel}`}
                target="_blank"
                rel="noreferrer"
                className="text-sky-300 hover:underline"
              >
                Watch on {w.type === "twitch" ? "Twitch" : "YouTube"} ↗
              </a>
            ))}
          <a href={`https://www.thebluealliance.com/event/${key}`} target="_blank" rel="noreferrer" className="text-neutral-400 hover:underline">
            TBA ↗
          </a>
          <a href={`https://www.statbotics.io/event/${key}`} target="_blank" rel="noreferrer" className="text-neutral-400 hover:underline">
            Statbotics ↗
          </a>
          {live && <AutoRefresh seconds={60} />}
        </div>
      </header>

      <Card title="Rankings">
        {rankingsRes.error ? (
          <DataError error={rankingsRes.error} />
        ) : rankings.length ? (
          <Table>
            <thead>
              <tr>
                <Th right>#</Th>
                <Th>Team</Th>
                <Th right>W-L-T</Th>
                {firstSort && <Th right>{firstSort.name}</Th>}
                <Th right>OPR</Th>
                <Th right>EPA</Th>
              </tr>
            </thead>
            <tbody>
              {rankings.map((r) => {
                const n = teamNumberFromKey(r.team_key);
                return (
                  <tr key={r.team_key} className="hover:bg-white/[0.03]">
                    <Td right className="font-semibold">{r.rank}</Td>
                    <Td>
                      <TeamLink program="frc" number={n} /> <span className="text-neutral-400">{names.get(n)}</span>
                    </Td>
                    <Td right>{r.record ? `${r.record.wins}-${r.record.losses}-${r.record.ties}` : "—"}</Td>
                    {firstSort && <Td right>{fmt(r.sort_orders?.[0], firstSort.precision)}</Td>}
                    <Td right className="font-semibold">{fmt(oprs[r.team_key])}</Td>
                    <Td right>{fmt(epas[n]?.total)}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : (
          <Empty>No rankings yet.</Empty>
        )}
        {unranked.length > 0 && (
          <div className="mt-4">
            <h3 className="mb-1 text-xs font-semibold text-neutral-300">
              {rankings.length ? "Not ranked" : "Teams"} ({unranked.length})
            </h3>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {unranked.map((n) => (
                <span key={n}>
                  <TeamLink program="frc" number={n} /> <span className="text-neutral-400">{names.get(n)}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </Card>

      <Card title="Matches">
        {matchesRes.error ? <DataError error={matchesRes.error} /> : <MatchTable program="frc" matches={matches} />}
      </Card>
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
