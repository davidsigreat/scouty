import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "@/components/Link";
import { AllTeams } from "@/components/race/AllTeams";
import { RaceFilters } from "@/components/race/RaceFilters";
import { RaceTable } from "@/components/race/RaceTable";
import { attempt, Card, DataError, Empty, Skeleton, Stat } from "@/components/ui";
import { dateRange } from "@/lib/format";
import { raceIndex, raceTotals, type RaceBoard } from "@/lib/race/build";
import { ALL, raceHref } from "@/lib/race/href";
import { loadRace, raceSeasons } from "@/lib/race/load";
import { worldsHref } from "@/lib/worlds/href";

export const metadata: Metadata = {
  title: "FRC race to Worlds",
  description: "How close every FRC team is to the FIRST Championship: regional pool and district points, who has a spot, and who is above or below the line.",
};

async function Content({ searchParams }: PageProps<"/worlds/race">) {
  const sp = await searchParams;
  const seasons = await raceSeasons();
  const season = seasons.includes(Number(sp.season)) ? Number(sp.season) : seasons[0];
  const res = await attempt(loadRace(season));
  const boards = res.data ?? [];
  const board = boards.find((b) => b.key === sp.group) ?? null;
  // Without a group, every team.
  const all = raceTotals(boards);
  const top = board ?? all;
  const find = typeof sp.team === "string" && /^\d{1,5}$/.test(sp.team) ? sp.team : "";

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold sm:text-3xl">FRC race to Worlds · {season}</h1>
        <p className="max-w-3xl text-sm text-neutral-400">
          Teams earn points at their events, and the best get a spot at the FIRST Championship. The line is where the spots would run out if they were
          given out right now.{" "}
          <Link href="/about#race" className="text-sky-300 hover:underline">
            How it works
          </Link>
          {" · "}
          <Link href={worldsHref("frc", season)} className="text-sky-300 hover:underline">
            Who&apos;s going
          </Link>
        </p>
      </header>
      {res.error ? (
        <DataError error={res.error} />
      ) : !boards.length ? null : (
        <>
          <RaceFilters season={season} seasons={seasons} group={board?.key ?? ALL} groups={[{ key: ALL, title: "All FRC teams" }, ...boards.map(({ key, title }) => ({ key, title }))]} />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {top.spots !== null && <Stat label="Worlds spots" value={top.spots} />}
            <Stat label="Taken" value={top.taken} />
            {top.direct > 0 && <Stat label="Still to win at regionals" value={top.direct} />}
            {top.state !== "over" && top.open !== null && <Stat label="Left by points" value={top.open} />}
            {board && board.line !== null && <Stat label="The line right now" value={`${board.line} points`} />}
          </div>
          <Card title={board?.title ?? "All FRC teams"}>
            {top.state === "before" ? (
              <NotYet start={top.start} season={season} seasons={seasons} group={board?.key ?? ALL} />
            ) : board ? (
              <Body key={`${season}:${board.key}:${find}`} board={board} season={season} find={find} />
            ) : (
              <Everyone key={`${season}:${find}`} boards={boards} over={all.state === "over"} season={season} find={find} />
            )}
          </Card>
        </>
      )}
    </div>
  );
}

function NotYet({ start, season, seasons, group }: { start: string | null; season: number; seasons: number[]; group: string }) {
  return (
    <Empty>
      {start ? `The race starts with the first event on ${dateRange(start, start)}.` : "No events are listed yet."}
      {seasons.includes(season - 1) && (
        <>
          {" "}
          <Link href={raceHref(season - 1, group)} className="text-sky-300 hover:underline">
            See how {season - 1} ended
          </Link>
        </>
      )}
    </Empty>
  );
}

/** Rows of the full list that come with the page. */
const FIRST_ROWS = 100;

function Everyone({ boards, over, season, find }: { boards: RaceBoard[]; over: boolean; season: number; find: string }) {
  const index = raceIndex(boards);
  return (
    <>
      <p className="mb-3 max-w-3xl text-sm text-neutral-300">
        {over && "The season is over, so these are the final points. "}
        District teams can earn far more points than regional teams, so points alone don&apos;t compare. Teams are in order of their place in their own group, next to how many
        spots that group has.
      </p>
      <AllTeams first={{ ...index, teams: index.teams.slice(0, FIRST_ROWS) }} total={index.teams.length} season={season} initialFind={find} />
    </>
  );
}

function Body({ board, season, find }: { board: RaceBoard; season: number; find: string }) {
  return (
    <>
      <p className="mb-3 max-w-3xl text-sm text-neutral-300">{note(board)}</p>
      <RaceTable board={board} season={season} initialFind={find} />
    </>
  );
}

function note(b: RaceBoard): string {
  if (b.state === "over") return "The season is over. These are the final points, and how each team got its spot.";
  if (b.spots === null) return "FIRST hasn't announced how many spots there are, so there's no line yet.";
  if (b.key === "pool") return "Each regional sends its best teams by points straight to Worlds. The rest of the spots go through the pool, a few each week after week 2. The line moves as more teams play.";
  return "District Championship points count three times, so expect big moves there. Its winners and some award winners also get in, which leaves fewer spots for points.";
}

export default function Page(props: PageProps<"/worlds/race">) {
  return (
    <Suspense fallback={<Skeleton lines={14} />}>
      <Content {...props} />
    </Suspense>
  );
}
