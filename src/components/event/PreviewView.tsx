import { starSeason } from "@/lib/event/stars";
import Link from "@/components/Link";
import { Suspense } from "react";
import { PercentileKey, Tinted } from "@/components/Percentile";
import { TeamAvatar } from "@/components/TeamAvatar";
import { attempt, Card, DataError, Empty, Skeleton, Table, Td, TeamLink, Th } from "@/components/ui";
import { loadPreview } from "@/lib/event/preview";
import { topIn, type PreviewKey } from "@/lib/event/preview-rank";
import type { NChart, NEvent } from "@/lib/event/types";
import { fmt, precise } from "@/lib/format";
import { currentSeasons } from "@/lib/seasons";
import { cutoffsOf, tierOf } from "@/lib/percentile";
import { EventChart } from "./EventChart";
import { QualsView } from "./views";

/** An event's main page: the preview until scores are in, then the results. */
export function EventHome({ ev }: { ev: NEvent }) {
  return ev.preview ? <PreviewView ev={ev} /> : <QualsView ev={ev} />;
}

/** Before an event's scores are in: its teams ranked by how they have done so far. */
export function PreviewView({ ev }: { ev: NEvent }) {
  if (!ev.preview) {
    return (
      <Card title="Preview">
        <Empty>
          {ev.matches.some((m) => m.redScore !== null) ? "Results are in, so the preview is over." : "There's no preview for this event."}{" "}
          <Link href={ev.basePath} className="text-sky-300 hover:underline">
            See the results
          </Link>
        </Empty>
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
  const [res, { today }] = await Promise.all([attempt(loadPreview(ev)), currentSeasons()]);
  if (res.error) return <DataError error={res.error} />;
  const { rows, stat, season, lastSeason, failed } = res.data;
  const known = rows.filter((r) => r.v.total !== null).length;
  const part = stat === "EPA" ? "EPA" : "OPR";
  const cols = (
    [
      ["total", stat],
      ["auto", `Auto ${part}`],
      ["teleop", ev.program === "frc" ? `Teleop ${part}` : `TeleOp ${part}`],
      ["endgame", `Endgame ${part}`],
    ] as [PreviewKey, string][]
  ).filter(([k]) => k === "total" || rows.some((r) => r.v[k] !== null));
  const cutoffs = Object.fromEntries(cols.map(([k]) => [k, cutoffsOf(rows.map((r) => r.v[k]))]));

  const points: NChart["points"] = rows.filter((r) => r.v.auto !== null && r.v.teleop !== null).map((r) => ({
    team: r.team,
    name: r.name,
    v: { ...r.v, ae: r.v.endgame === null ? null : r.v.auto! + r.v.endgame },
  }));
  const hasEnd = cols.some(([k]) => k === "endgame");
  const chart: NChart | null =
    points.length < 3
      ? null
      : {
          axes: [...(hasEnd ? [{ key: "ae", label: `Auto + Endgame ${part}` }] : []), ...cols.map(([key, label]) => ({ key: key as string, label }))],
          x: "teleop",
          y: hasEnd ? "ae" : "auto",
          // A team's best auto and teleop OPRs can come from different events, so they don't add up.
          total: "total",
          separate: part === "OPR",
          points,
          note: `${season} ${stat !== "EPA" ? "best OPRs from FTCScout" : ev.program === "frc" ? "EPA from Statbotics" : "EPA worked out by AllianceScope from FTCScout's scores"}.`,
        };

  return (
    <div className="space-y-5">
      <div className="space-y-1 text-sm text-neutral-400">
        {ev.end.slice(0, 10) < today && (
          <p className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-neutral-200">
            This event is over, but its scores haven&apos;t been posted yet. They can take a few days. Until then, here is how its teams are doing this season.
          </p>
        )}
        {lastSeason ? (
          <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-amber-200">
            These are {season} numbers, because the {ev.seasonLabel} season hasn&apos;t started. The game changes every year, so treat them as a rough guide.
          </p>
        ) : (
          <p>
            {stat === "EPA" ? `Each team's current ${season} EPA.` : `Each team's best OPR at any event so far in ${season}.`} This tab goes away once scores are in.
          </p>
        )}
        {known < rows.length && (
          <p>
            {known} of {rows.length} teams have played {lastSeason ? `in ${season}` : "this season"}.
            {failed > 0 && ` ${failed} couldn't be loaded right now.`}
          </p>
        )}
      </div>

      {known > 0 && (
        <div className={`grid gap-5 md:grid-cols-2 ${cols.length > 3 ? "lg:grid-cols-3" : ""}`}>
          {cols
            .filter(([k]) => k !== "total")
            .map(([key, label]) => (
              <Card key={key} title={`Top ${label}`}>
                <ol className="space-y-1.5 text-sm">
                  {topIn(rows, key).map((r) => (
                    <li key={r.team} className="flex justify-between gap-2">
                      <span className="truncate">
                        <TeamLink program={ev.program} number={r.team} season={starSeason(ev)} /> <span className="text-neutral-400">{r.name}</span>
                      </span>
                      <span title={precise(r.v[key])} className="font-semibold tabular-nums">{fmt(r.v[key])}</span>
                    </li>
                  ))}
                </ol>
              </Card>
            ))}
        </div>
      )}

      <Card title={`Teams by ${stat} · ${rows.length}`}>
        <Table>
          <thead>
            <tr>
              <Th right>#</Th>
              <Th pin>Team</Th>
              {cols.map(([k, label]) => (
                <Th key={k} right>
                  {label}
                </Th>
              ))}
              <Th right>{season} W-L-T</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.team} className="hover:bg-white/[0.03]">
                <Td right className="text-neutral-400">
                  {r.rank ?? "–"}
                </Td>
                <Td pin>
                  <TeamAvatar program={ev.program} number={r.team} className="mr-1.5" />
                  <TeamLink program={ev.program} number={r.team} season={starSeason(ev)} /> <span className="text-neutral-400">{r.name}</span>
                </Td>
                {cols.map(([k]) => (
                  <Td key={k} right>
                    {r.v[k] === null ? <span className="text-neutral-500">–</span> : <Tinted tier={tierOf(r.v[k], cutoffs[k])} v={r.v[k]}>{fmt(r.v[k])}</Tinted>}
                  </Td>
                ))}
                <Td right className="text-neutral-400">
                  {r.record ?? "no matches yet"}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
        {cutoffs.total && (
          <div className="pt-3">
            <PercentileKey note="among the teams at this event" />
          </div>
        )}
      </Card>

      {chart && (
        <Card title="Team strengths">
          <EventChart chart={chart} program={ev.program} />
        </Card>
      )}
    </div>
  );
}
