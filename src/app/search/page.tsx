import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { SearchBox } from "@/components/SearchBox";
import { SearchTabs } from "@/components/SearchTabs";
import { TeamAvatar } from "@/components/TeamAvatar";
import { EventTypeBadge } from "@/components/EventTypeBadge";
import { attempt, Card, DataError, Empty, Skeleton, type DataErr } from "@/components/ui";
import { ftcEvents, ftcSearchTeams, ftcTeamBasic } from "@/lib/ftcscout";
import { tbaEvents, tbaSearchIndex, tbaTeam } from "@/lib/tba";
import { frcEventKind, ftcEventKind, type EventKind } from "@/lib/events/kind";
import { place } from "@/lib/format";
import { currentSeasons, ftcSeasonLabel } from "@/lib/seasons";

export const metadata: Metadata = { title: "Search" };

type Hit = { program: "frc" | "ftc"; href: string; title: string; sub?: string; team?: number; kind?: EventKind };

/** Most results shown per list. */
const TEAM_LIMIT = 15;
const EVENT_LIMIT = 20;
const GRID = "grid items-start gap-4 *:min-w-0 md:grid-cols-2";

function Results({ title, hits, error }: { title: string; hits: Hit[]; error?: DataErr | null }) {
  return (
    <Card title={title}>
      {error ? (
        <DataError error={error} />
      ) : hits.length ? (
        <ul className="divide-y divide-white/5">
          {hits.map((h) => (
            <li key={h.href} className="flex items-center gap-3 py-2">
              {h.kind && <EventTypeBadge kind={h.kind} />}
              {h.team && <TeamAvatar program={h.program} number={h.team} size={28} />}
              <div className="min-w-0 flex-1">
                <Link href={h.href} className="block truncate font-medium hover:text-sky-300">
                  {h.title}
                </Link>
                {h.sub && <div className="truncate text-xs text-neutral-500">{h.sub}</div>}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No matches.</Empty>
      )}
    </Card>
  );
}

async function SearchResults({ searchParams }: PageProps<"/search">) {
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim();
  if (!q) return <Empty>Type a team number, team name, event name or event code.</Empty>;

  const { ftc: ftcSeason } = await currentSeasons();
  const needle = q.toLowerCase();
  // Event codes: exact, or a prefix of at least 3 characters ("ushi" finds every USHI… event).
  const codeMatch = (code: string) => code === needle || (needle.length >= 3 && !needle.includes(" ") && code.startsWith(needle));

  // A bare number: look the team up in both programs.
  if (/^\d{1,6}$/.test(q)) {
    const n = Number(q);
    const [frc, ftc] = await Promise.all([attempt(tbaTeam(n)), attempt(ftcTeamBasic(n))]);
    const frcHits: Hit[] = frc.data
      ? [{ program: "frc", href: `/frc/team/${n}`, team: n, title: `${n} · ${frc.data.nickname}`, sub: place(frc.data.city, frc.data.state_prov, frc.data.country) }]
      : [];
    const ftcHits: Hit[] = ftc.data
      ? [{ program: "ftc", href: `/ftc/team/${n}`, team: n, title: `${n} · ${ftc.data.name}`, sub: place(ftc.data.city, ftc.data.state, ftc.data.country) }]
      : [];
    return (
      <div className={GRID}>
        <Results title="FRC team" hits={frcHits} error={frc.error} />
        <Results title="FTC team" hits={ftcHits} error={ftc.error} />
      </div>
    );
  }

  // Text: team names and event names across both programs.
  const [ftcTeams, frcIndex, ftcEv, ftcEvPrev] = await Promise.all([
    attempt(ftcSearchTeams(q)),
    attempt(tbaSearchIndex()),
    attempt(ftcEvents(ftcSeason)),
    attempt(ftcEvents(ftcSeason - 1)),
  ]);

  const frcTeamHits: Hit[] = (frcIndex.data?.teams ?? [])
    .filter((t) => t.nickname?.toLowerCase().includes(needle))
    .slice(0, TEAM_LIMIT)
    .map((t) => {
      const n = t.key.replace("frc", "");
      return { program: "frc", href: `/frc/team/${n}`, team: Number(n), title: `${n} · ${t.nickname}` };
    });
  const ftcTeamHits: Hit[] = (ftcTeams.data ?? []).slice(0, TEAM_LIMIT).map((t) => ({
    program: "ftc",
    href: `/ftc/team/${t.number}`,
    team: t.number,
    title: `${t.number} · ${t.name}`,
    sub: place(t.city, t.state, t.country),
  }));

  const ftcEventHits: Hit[] = [...(ftcEv.data ?? []), ...(ftcEvPrev.data ?? [])]
    .filter((e) => e.name.toLowerCase().includes(needle) || codeMatch(e.code.toLowerCase()))
    .sort((a, b) => Number(b.code.toLowerCase() === needle) - Number(a.code.toLowerCase() === needle))
    .slice(0, EVENT_LIMIT)
    .map((e) => ({
      program: "ftc",
      href: `/ftc/event/${e.season}/${e.code}`,
      title: e.name,
      kind: ftcEventKind(e.type, e.name),
      sub: `${ftcSeasonLabel(e.season)} · ${e.code} · ${place(e.city, e.state, e.country)}`,
    }));

  const frcMatches = (frcIndex.data?.events ?? [])
    // Match the name, the full key ("2026hiho") or the code without the year ("hiho").
    .filter((e) => e.name.toLowerCase().includes(needle) || e.key === needle || codeMatch(e.key.slice(4)))
    .sort((a, b) => Number(b.key.slice(4) === needle) - Number(a.key.slice(4) === needle) || b.key.localeCompare(a.key))
    .slice(0, EVENT_LIMIT);
  // The search index has only names, so get each event's type and place from its year's list. If a
  // year fails to load, its events still show, without the type.
  const years = [...new Set(frcMatches.map((e) => Number(e.key.slice(0, 4))))];
  const lists = await Promise.all(years.map((y) => attempt(tbaEvents(y))));
  const details = new Map(lists.flatMap((l) => l.data ?? []).map((e) => [e.key, e]));
  const frcEventHits: Hit[] = frcMatches.map((e) => {
    const d = details.get(e.key);
    return {
      program: "frc",
      href: `/frc/event/${e.key}`,
      title: e.name,
      kind: d && frcEventKind(d.event_type),
      sub: [e.key.slice(0, 4), e.key.slice(4), d && place(d.city, d.state_prov, d.country)].filter(Boolean).join(" · "),
    };
  });

  // Lists are cut off at a limit, so show "15+" when one is full.
  const count = (a: Hit[], b: Hit[], limit: number) => `${a.length + b.length}${a.length >= limit || b.length >= limit ? "+" : ""}`;
  // Start on events for an event code, or when no team matches; ?show= overrides.
  const isEventCode = frcMatches.some((e) => e.key === needle || e.key.slice(4) === needle) || ftcEventHits.some((h) => h.href.toLowerCase().endsWith(`/${needle}`));
  const hasTeams = frcTeamHits.length + ftcTeamHits.length > 0;
  const hasEvents = frcEventHits.length + ftcEventHits.length > 0;
  const best = isEventCode || (!hasTeams && hasEvents) ? "events" : "teams";

  return (
    <SearchTabs
      key={q}
      initial={sp.show === "teams" || sp.show === "events" ? sp.show : best}
      counts={{ teams: count(frcTeamHits, ftcTeamHits, TEAM_LIMIT), events: count(frcEventHits, ftcEventHits, EVENT_LIMIT) }}
      teams={
        <div className={GRID}>
          <Results title="FRC teams" hits={frcTeamHits} error={frcIndex.error} />
          <Results title="FTC teams" hits={ftcTeamHits} error={ftcTeams.error} />
        </div>
      }
      events={
        <div className={GRID}>
          <Results title="FRC events" hits={frcEventHits} error={frcIndex.error} />
          <Results title="FTC events (last two seasons)" hits={ftcEventHits} error={ftcEv.error} />
        </div>
      }
    />
  );
}

export default function Page(props: PageProps<"/search">) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Search</h1>
      <Suspense>
        <SearchField {...props} />
      </Suspense>
      <Suspense fallback={<Skeleton lines={8} />}>
        <SearchResults {...props} />
      </Suspense>
    </div>
  );
}

async function SearchField({ searchParams }: PageProps<"/search">) {
  const sp = await searchParams;
  return <SearchBox big defaultValue={typeof sp.q === "string" ? sp.q : ""} />;
}
