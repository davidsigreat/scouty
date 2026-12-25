import Link from "@/components/Link";
import { attempt, Card, DataError, Empty, ProgramBadge } from "@/components/ui";
import { currentSeasons, ftcSeasonLabel } from "@/lib/seasons";
import type { Region } from "@/lib/regions/list";
import { teamsIn, worldsIn, type Program } from "@/lib/worlds/build";
import { worldsHref } from "@/lib/worlds/href";
import { loadWorlds, worldsSeasons } from "@/lib/worlds/load";
import { WorldsGroups } from "./WorldsGroups";

/** A region's teams with a Worlds spot this season. */
export async function RegionWorlds({ region, program }: { region: Region; program: Program }) {
  const [[season], { today }] = await Promise.all([worldsSeasons(program), currentSeasons()]);
  const res = await attempt(loadWorlds(program, season));
  const groups = res.data ? worldsIn(res.data, region).groups : [];
  // Events that are over but not posted are listed too, with a tag.
  const earned = groups.filter((g) => g.progress === "pending" || g.teams.some((t) => t.status !== "declined"));
  const here = earned.filter((g) => !g.away);
  const away = earned.filter((g) => g.away);
  const open = groups.filter((g) => !g.teams.length && g.progress !== "pending").reduce((n, g) => n + (g.spots ?? 0), 0);
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <ProgramBadge program={program} /> Worlds {program === "frc" ? season : ftcSeasonLabel(season)}
          {teamsIn(earned) > 0 && ` · ${teamsIn(earned)}`}
        </span>
      }
      action={
        <Link href={worldsHref(program, season, region.slug)} className="tap-text whitespace-nowrap text-xs text-sky-300 hover:underline">
          Worlds list →<span className="sr-only"> for {program.toUpperCase()}</span>
        </Link>
      }
    >
      {res.error ? (
        <DataError error={res.error} />
      ) : (
        <div className="space-y-3">
          {here.length > 0 && <WorldsGroups program={program} groups={here} today={today} />}
          {away.length > 0 && (
            <div>
              <h3 className="mb-2 text-xs font-semibold text-neutral-300">Won outside {region.name}</h3>
              <WorldsGroups program={program} groups={away} today={today} />
            </div>
          )}
          {!earned.length && <Empty>No teams from here have earned a spot yet.</Empty>}
          {open > 0 && <p className="text-xs text-neutral-400">{open === 1 ? "1 spot" : `${open} spots`} still to be won here.</p>}
        </div>
      )}
    </Card>
  );
}
