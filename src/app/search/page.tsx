import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { SearchBox } from "@/components/SearchBox";
import { attempt, Card, DataError, Empty, ProgramBadge, Skeleton, type DataErr } from "@/components/ui";
import { ftcEvents, ftcSearchTeams, ftcTeamBasic } from "@/lib/ftcscout";
import { tbaSearchIndex, tbaTeam } from "@/lib/tba";
import { place } from "@/lib/format";
import { currentSeasons, ftcSeasonLabel } from "@/lib/seasons";

export const metadata: Metadata = { title: "Search" };

type Hit = { program: "frc" | "ftc"; href: string; title: string; sub?: string };

function Results({ title, hits, error }: { title: string; hits: Hit[]; error?: DataErr | null }) {
  return (
    <Card title={title}>
      {error ? (
        <DataError error={error} />
      ) : hits.length ? (
        <ul className="divide-y divide-white/5">
          {hits.map((h) => (
            <li key={h.href} className="flex items-center gap-2 py-2">
              <ProgramBadge program={h.program} />
              <Link href={h.href} className="font-medium hover:text-sky-300">
                {h.title}
              </Link>
              {h.sub && <span className="truncate text-sm text-neutral-500">{h.sub}</span>}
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
  if (!q) return <Empty>Type a team number, team name or event name.</Empty>;

  const { ftc: ftcSeason } = await currentSeasons();
  const needle = q.toLowerCase();

  // A bare number: look the team up in both programs.
  if (/^\d{1,6}$/.test(q)) {
    const n = Number(q);
    const [frc, ftc] = await Promise.all([attempt(tbaTeam(n)), attempt(ftcTeamBasic(n))]);
    const hits: Hit[] = [];
    if (frc.data) hits.push({ program: "frc", href: `/frc/team/${n}`, title: `${n} · ${frc.data.nickname}`, sub: place(frc.data.city, frc.data.state_prov, frc.data.country) });
    if (ftc.data) hits.push({ program: "ftc", href: `/ftc/team/${n}`, title: `${n} · ${ftc.data.name}`, sub: place(ftc.data.city, ftc.data.state, ftc.data.country) });
    return (
      <div className="space-y-4">
        <Results title={`Team ${n}`} hits={hits} />
        {frc.error && <DataError error={frc.error} />}
        {ftc.error && <DataError error={ftc.error} />}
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

  const teamHits: Hit[] = [
    ...(frcIndex.data?.teams ?? [])
      .filter((t) => t.nickname?.toLowerCase().includes(needle))
      .slice(0, 15)
      .map((t) => {
        const n = t.key.replace("frc", "");
        return { program: "frc" as const, href: `/frc/team/${n}`, title: `${n} · ${t.nickname}` };
      }),
    ...(ftcTeams.data ?? []).slice(0, 15).map((t) => ({
      program: "ftc" as const,
      href: `/ftc/team/${t.number}`,
      title: `${t.number} · ${t.name}`,
      sub: place(t.city, t.state, t.country),
    })),
  ];

  const ftcEventHits: Hit[] = [...(ftcEv.data ?? []), ...(ftcEvPrev.data ?? [])]
    .filter((e) => e.name.toLowerCase().includes(needle) || e.code.toLowerCase() === needle)
    .slice(0, 20)
    .map((e) => ({
      program: "ftc",
      href: `/ftc/event/${e.season}/${e.code}`,
      title: e.name,
      sub: `${ftcSeasonLabel(e.season)} · ${place(e.city, e.state, e.country)}`,
    }));

  const frcEventHits: Hit[] = (frcIndex.data?.events ?? [])
    .filter((e) => e.name.toLowerCase().includes(needle) || e.key === needle)
    .sort((a, b) => b.key.localeCompare(a.key))
    .slice(0, 20)
    .map((e) => ({ program: "frc", href: `/frc/event/${e.key}`, title: e.name, sub: e.key.slice(0, 4) }));

  return (
    <div className="space-y-4">
      <Results title="Teams" hits={teamHits} error={ftcTeams.error} />
      <div className="grid gap-4 md:grid-cols-2">
        <Results title="FRC events" hits={frcEventHits} error={frcIndex.error} />
        <Results title="FTC events (last two seasons)" hits={ftcEventHits} error={ftcEv.error} />
      </div>
    </div>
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
