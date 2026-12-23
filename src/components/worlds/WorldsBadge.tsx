import Link from "@/components/Link";
import { attempt } from "@/components/ui";
import { worldsSpot, type Program } from "@/lib/worlds/build";
import { worldsHref } from "@/lib/worlds/href";
import { loadWorlds } from "@/lib/worlds/load";

/** On a team's page: that it earned a Worlds spot this season, and where. Nothing if it didn't, or the list can't load. */
export async function WorldsBadge({ program, season, team }: { program: Program; season: number; team: number }) {
  const list = (await attempt(loadWorlds(program, season))).data;
  const spot = list && worldsSpot(list, team);
  if (!spot) return null;
  const went = list.checked && spot.team.status === "in";
  const { key, title } = spot.group;
  return (
    <Link
      href={worldsHref(program, season, "", key)}
      className="tap mt-2 inline-flex max-w-full rounded-md border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-sm text-amber-200 hover:bg-amber-400/20"
    >
      {went ? "Went to Worlds" : "Earned a Worlds spot"}
      {key !== "other" && key !== "pre" && ` · ${title}`}
    </Link>
  );
}
