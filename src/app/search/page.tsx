import Link from "@/components/Link";
import { SubPlace } from "@/components/Place";
import { Suspense } from "react";
import type { Metadata } from "next";
import { SearchBox } from "@/components/SearchBox";
import { SearchTabs } from "@/components/SearchTabs";
import { TeamAvatar } from "@/components/TeamAvatar";
import { attempt, Card, DataError, Empty, Skeleton, type DataErr } from "@/components/ui";
import { ftcTeamBasic } from "@/lib/ftcscout";
import { frcTeam } from "@/lib/frc-first";
import { place } from "@/lib/format";
import { searchPage } from "@/lib/search";
import type { Hit } from "@/lib/search/types";

export const metadata: Metadata = { title: "Search teams and events", description: "Find an FRC or FTC team or event by name, number or code." };

/** Result of looking up one team number in one program. */
function TeamResult({ title, hit, error }: { title: string; hit: Hit | null; error: DataErr | null }) {
  return (
    <Card title={title}>
      {error ? (
        <DataError error={error} />
      ) : hit ? (
        <div className="relative flex items-center gap-3">
          <TeamAvatar program={hit.program} number={hit.team!} size={28} />
          <div className="min-w-0 flex-1">
            <Link href={hit.href} className="clip-name font-medium hover:text-sky-300 after:absolute after:inset-0">
              {hit.title}
            </Link>
            <div className="clip-name text-xs text-neutral-500">{hit.sub && <SubPlace>{hit.sub}</SubPlace>}</div>
          </div>
        </div>
      ) : (
        <Empty>No matches.</Empty>
      )}
    </Card>
  );
}

async function SearchResults({ searchParams }: PageProps<"/search">) {
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 100);
  if (!q) return <Empty>Type a team number, team name, event name or event code.</Empty>;

  // A bare number: look the team up in both programs.
  if (/^\d{1,6}$/.test(q)) {
    const n = Number(q);
    const [frc, ftc] = await Promise.all([attempt(frcTeam(n)), attempt(ftcTeamBasic(n))]);
    return (
      <div className="grid items-start gap-4 *:min-w-0 md:grid-cols-2">
        <TeamResult
          title="FRC team"
          error={frc.error}
          hit={frc.data && { program: "frc", href: `/frc/team/${n}`, team: n, title: `${n} · ${frc.data.nickname}`, sub: place(frc.data.city, frc.data.state_prov, frc.data.country) }}
        />
        <TeamResult
          title="FTC team"
          error={ftc.error}
          hit={ftc.data && { program: "ftc", href: `/ftc/team/${n}`, team: n, title: `${n} · ${ftc.data.name}`, sub: place(ftc.data.city, ftc.data.state, ftc.data.country) }}
        />
      </div>
    );
  }

  // Text: the first page of each list; the rest loads on scroll.
  const [frcTeams, ftcTeams, frcEvents, ftcEvents] = await Promise.all([
    attempt(searchPage("frc-teams", q)),
    attempt(searchPage("ftc-teams", q)),
    attempt(searchPage("frc-events", q)),
    attempt(searchPage("ftc-events", q)),
  ]);
  const fail = (r: { error: DataErr | null }) => (r.error ? <DataError error={r.error} /> : undefined);

  // Start on events for an event code, or when no team matches; ?show= overrides.
  const teams = [...(frcTeams.data?.hits ?? []), ...(ftcTeams.data?.hits ?? [])];
  const events = [...(frcEvents.data?.hits ?? []), ...(ftcEvents.data?.hits ?? [])];
  const needle = q.toLowerCase();
  const isEventCode = events.some((h) => {
    const code = h.href.split("/").pop()!.toLowerCase();
    return code === needle || (h.program === "frc" && code.slice(4) === needle);
  });
  const best = isEventCode || (!teams.length && events.length) ? "events" : "teams";

  return (
    <SearchTabs
      key={q}
      q={q}
      initial={sp.show === "teams" || sp.show === "events" ? sp.show : best}
      pages={{ "frc-teams": frcTeams.data, "ftc-teams": ftcTeams.data, "frc-events": frcEvents.data, "ftc-events": ftcEvents.data }}
      errors={{ "frc-teams": fail(frcTeams), "ftc-teams": fail(ftcTeams), "frc-events": fail(frcEvents), "ftc-events": fail(ftcEvents) }}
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
