import { io } from "next/cache";
import Link from "@/components/Link";
import { Suspense } from "react";
import { attempt, Card, DataError, Empty, Skeleton, Table, Td, TeamLink, Th } from "@/components/ui";
import { TeamAvatar } from "@/components/TeamAvatar";
import { ADV_LABEL, hasAdvancement, isAdvancing, orderRows, POINT_COLS, pointRows, POINTS_FIRST, statuses, type Advancement } from "@/lib/event/advancement";
import { starSeason } from "@/lib/event/stars";
import type { NEvent } from "@/lib/event/types";
import { ftcEventAdvancement } from "@/lib/ftc-official";
import { ftcEvents } from "@/lib/ftc-first";
import { worldsTeams } from "@/lib/worlds/build";
import { loadWorlds } from "@/lib/worlds/load";
import { EventTeamTable } from "./EventTeamTable";

const PAPER = "https://community.firstinspires.org/hubfs/web/program/ftc/2026-advancement-whitepaper-v1.pdf";

/** Which teams go on from an FTC event, and how each one's points added up. */
export function AdvancementView({ ev }: { ev: NEvent }) {
  if (!hasAdvancement(ev)) {
    return (
      <Card title="Advancement">
        <Empty>There&apos;s no advancement to show for this event.</Empty>
      </Card>
    );
  }
  return (
    <Suspense fallback={<Skeleton lines={12} />}>
      <Body ev={ev} />
    </Suspense>
  );
}

async function Body({ ev }: { ev: NEvent }) {
  const [, , , year, code] = ev.basePath.split("/");
  const season = Number(year);
  const res = await attempt(ftcEventAdvancement(season, code, ev.start, ev.end));
  if (res.error) return <DataError error={res.error} />;
  // The same list the Worlds stars come from, so the two agree. Without it, the spots are counted in order.
  const worldsRes = res.data.reserved > 0 && res.data.line.length > 0 ? await attempt(loadWorlds("ftc", season)) : null;
  if (worldsRes?.error) await io(); // don't save a page that's missing part of its data
  const worlds = worldsRes?.data;
  const a = worlds ? { ...res.data, worlds: worldsTeams(worlds) } : res.data;
  const byPoints = season >= POINTS_FIRST;

  return (
    <Card title={byPoints ? "Advancement points" : "Advancement"}>
      <div className="space-y-3">
        <Summary a={a} season={season} />
        {byPoints && a.points.length > 0 ? (
          <EventTeamTable program="ftc" starSeason={starSeason(ev)} cols={POINT_COLS} rows={pointRows(ev, a)} initial="rank" />
        ) : (
          a.line.length > 0 && <OrderTable ev={ev} a={a} />
        )}
        <HowItWorks byPoints={byPoints} />
      </div>
    </Card>
  );
}

const teams = (n: number) => `${n} team${n === 1 ? "" : "s"}`;

async function Summary({ a, season }: { a: Advancement; season: number }) {
  const all = [...statuses(a).values()];
  const count = all.filter(isAdvancing).length;
  const worlds = all.filter((s) => s === "worlds").length;
  if (!a.to && !a.slots && !all.length) {
    return <Empty>{a.points.length ? "No teams are listed as advancing from this event." : "FIRST hasn't listed any teams advancing from this event."}</Empty>;
  }
  const to = a.to && <Destination to={a.to} season={season} />;
  if (!all.length) {
    return (
      <Empty>
        {a.slots > 0 ? `${teams(a.slots)} can advance` : "Teams can advance"}
        {to && <> to {to}</>}. Who advanced shows up here once the event posts it.
      </Empty>
    );
  }
  return (
    <p className="text-sm text-neutral-300">
      <span aria-hidden className="mr-1.5 inline-block size-2.5 rounded-sm bg-emerald-400/60" />
      <strong className="text-neutral-100">{teams(count)} advanced</strong>
      {worlds > 0 ? `: ${worlds} to Worlds${count > worlds ? ` and ${count - worlds} to Premier Events` : ""}` : to && <> to {to}</>}.
    </p>
  );
}

/** The next event by name, linked, if it's a single event we know. */
async function Destination({ to, season }: { to: string; season: number }) {
  if (!/^[A-Z0-9]+$/.test(to)) return to;
  const next = (await attempt(ftcEvents(season))).data?.find((e) => e.code === to);
  if (!next) return to;
  return (
    <Link href={`/ftc/event/${season}/${to}`} className="text-sky-300 hover:underline">
      {next.name}
    </Link>
  );
}

/** Before points: the teams in line and what qualified each one. */
function OrderTable({ ev, a }: { ev: NEvent; a: Advancement }) {
  const names = new Map(ev.teams.map((t) => [t.number, t.name]));
  return (
    <Table>
      <thead>
        <tr>
          <Th right>#</Th>
          <Th pin>Team</Th>
          <Th>Result</Th>
          <Th>Qualified as</Th>
        </tr>
      </thead>
      <tbody>
        {orderRows(a).map((r, i) => (
          <tr key={r.team} className="hover:bg-white/[0.03]">
            <Td right>{i + 1}</Td>
            <Td pin>
              <TeamAvatar program="ftc" number={r.team} className="mr-1.5" />
              <TeamLink program="ftc" number={r.team} season={starSeason(ev)} /> <span className="text-neutral-400">{names.get(r.team)}</span>
            </Td>
            <Td className={isAdvancing(r.status) ? "text-emerald-300" : "text-neutral-400"}>{ADV_LABEL[r.status]}</Td>
            <Td className="text-neutral-300">{r.reasons.join(", ")}</Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function HowItWorks({ byPoints }: { byPoints: boolean }) {
  return (
    <p className="text-xs text-neutral-400">
      {byPoints ? (
        <>
          Teams earn 2 to 16 points for their qualification rank, 21 minus their alliance&apos;s number if they&apos;re on one, 40, 20, 10 or 5 for
          finishing 1st to 4th in the playoffs, and up to 60 for judged team awards. The highest totals advance, skipping teams that already have a
          spot. Points come from <i>FIRST</i>, with ties already broken.{" "}
          <a href={PAPER} target="_blank" rel="noreferrer" className="text-sky-300 hover:underline">
            How points work ↗
          </a>
        </>
      ) : (
        <>
          Before 2025–26, teams advanced in a fixed order of awards and playoff results, starting with the Inspire Award winner and the winning
          alliance&apos;s captain. Teams that already had a spot were skipped.
        </>
      )}
    </p>
  );
}
