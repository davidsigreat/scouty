import { loadEvent } from "@/lib/api/load-event";
import { badRequest, parseProgram, parseTeamIds, route } from "@/lib/api/v1";
import { hasPicks } from "@/lib/event/tabs";
import { loadPicks } from "@/lib/prep/load-picks";
import { pickScore, rankPicks, weakestPart, type PickSort } from "@/lib/prep/picks";

const SORTS: PickSort[] = ["fit", "total", "auto", "teleop", "endgame"];

/**
 * Alliance partners to pick, best first: /api/v1/frc/events/2026hiho/suggestions?alliance=4270&taken=359,11019
 * `alliance` is your team, then anyone you've already picked. Works the same as the site's Alliance picks tab.
 */
export const GET = route(async (req, ctx: RouteContext<"/api/v1/[program]/events/[id]/suggestions">) => {
  const p = await ctx.params;
  const alliance = parseTeamIds(req, "alliance");
  const taken = parseTeamIds(req, "taken");
  const asked = (req.nextUrl.searchParams.get("sort") ?? "fit") as PickSort;
  if (!SORTS.includes(asked)) throw badRequest(`sort must be one of ${SORTS.join(", ")}.`);

  const { ev, id, maxAge } = await loadEvent(parseProgram(p.program), p.id);
  const open = hasPicks(ev);
  // An event that's over can still be ranked by its own stats, but today's season stats would be misleading.
  if (!open && !ev.chart) return { body: { event: id, selectionOpen: false, statsFrom: null, weakestPart: null, sort: asked, data: [] }, maxAge };

  const { teams, source } = await loadPicks(ev);
  const absent = [...alliance, ...taken].filter((t) => !teams.some((x) => x.team === t));
  if (absent.length) throw badRequest(`Not at this event: ${absent.join(", ")}.`);
  const weak = alliance.length ? weakestPart(teams, teams.filter((t) => alliance.includes(t.team))) : null;
  // Without an alliance there's nothing to fit, so the order is the overall one.
  const sort = asked === "fit" && !alliance.length ? "total" : asked;
  const data = rankPicks(teams, [...alliance, ...taken], sort, weak).map((t) => ({
    team: t.team,
    name: t.name,
    score: pickScore(t, sort, weak),
    rank: t.rank,
    record: t.record,
    stats: t.v,
  }));
  return { body: { event: id, selectionOpen: open, statsFrom: source, weakestPart: weak, sort, data }, maxAge };
});
