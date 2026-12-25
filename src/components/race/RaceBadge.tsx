import Link from "@/components/Link";
import { attempt } from "@/components/ui";
import { gapOf, raceTeam } from "@/lib/race/build";
import { raceHref } from "@/lib/race/href";
import { loadRace } from "@/lib/race/load";

/** On an FRC team's page during the season: how far it is from a Worlds spot. Nothing once it has one. */
export async function RaceBadge({ season, team }: { season: number; team: number }) {
  const boards = (await attempt(loadRace(season))).data;
  const found = boards && raceTeam(boards, team);
  const gap = found && found.team.played > 0 ? gapOf(found.board, found.team) : null;
  if (!found || gap === null) return null;
  const { board, team: t } = found;
  const where = gap === 0 ? "at" : `${Math.abs(gap)} ${Math.abs(gap) === 1 ? "point" : "points"} ${gap > 0 ? "above" : "below"}`;
  return (
    <Link href={raceHref(season, board.key, team)} className="tap mt-2 inline-flex max-w-full rounded-md border border-sky-400/30 bg-sky-400/10 px-2 py-0.5 text-sm text-sky-200 hover:bg-sky-400/20">
      Race to Worlds: #{t.rank}, {where} the line
    </Link>
  );
}
