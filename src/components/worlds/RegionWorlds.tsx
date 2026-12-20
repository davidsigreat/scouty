import Link from "next/link";
import { attempt, Card, DataError, Empty, ProgramBadge } from "@/components/ui";
import { ftcSeasonLabel } from "@/lib/seasons";
import type { Region } from "@/lib/regions/list";
import { teamsIn, worldsIn, type Program } from "@/lib/worlds/build";
import { worldsHref } from "@/lib/worlds/href";
import { loadWorlds, worldsSeasons } from "@/lib/worlds/load";
import { WorldsGroups } from "./WorldsGroups";

/** A region's teams with a Worlds spot this season. */
export async function RegionWorlds({ region, program }: { region: Region; program: Program }) {
  const [season] = await worldsSeasons(program);
  const res = await attempt(loadWorlds(program, season));
  const groups = res.data ? worldsIn(res.data, region).groups : [];
  const earned = groups.filter((g) => g.teams.some((t) => t.status !== "declined"));
  const open = groups.filter((g) => !g.teams.length).reduce((n, g) => n + (g.spots ?? 0), 0);
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <ProgramBadge program={program} /> Worlds {program === "frc" ? season : ftcSeasonLabel(season)}
          {earned.length > 0 && ` · ${teamsIn(earned)}`}
        </span>
      }
      action={
        <Link href={worldsHref(program, season, region.slug)} className="whitespace-nowrap text-xs text-sky-300 hover:underline">
          Worlds list →
        </Link>
      }
    >
      {res.error ? (
        <DataError error={res.error} />
      ) : (
        <div className="space-y-3">
          {earned.length > 0 ? <WorldsGroups program={program} groups={earned} /> : <Empty>No teams from here have earned a spot yet.</Empty>}
          {open > 0 && <p className="text-xs text-neutral-400">{open === 1 ? "1 spot" : `${open} spots`} still to be won here.</p>}
        </div>
      )}
    </Card>
  );
}
