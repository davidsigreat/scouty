import { teamRowOut } from "@/lib/api/format";
import { badRequest, parseCount, parseProgram, parseSeason, route, sourceDown } from "@/lib/api/v1";
import { PAGE_SIZE, parseListQuery } from "@/lib/teams/filters";
import { frcTeamsPage } from "@/lib/teams/frc";
import { ftcTeamsPage } from "@/lib/teams/ftc";

/** A season's teams, best first, 50 at a time: /api/v1/frc/teams?season=2026&country=USA&state=HI&sort=auto&offset=50 */
export const GET = route(async (req, ctx: RouteContext<"/api/v1/[program]/teams">) => {
  const program = parseProgram((await ctx.params).program);
  const sp = req.nextUrl.searchParams;
  const asked = await parseSeason(req, program);
  const offset = parseCount(req, "offset", 0, 0, 1_000_000);
  if (offset % PAGE_SIZE) throw badRequest(`offset must be a multiple of ${PAGE_SIZE}.`);

  const q = parseListQuery((k) => (k === "cols" || k === "view" ? null : sp.get(k)));
  let found;
  if (program === "frc") found = await frcTeamsPage(q, offset);
  else {
    const ftc = await ftcTeamsPage(q, offset);
    if (!ftc.region) throw badRequest("Unknown country, or one that also needs a state (Canada).");
    found = ftc;
  }
  const { season, sort, page } = found;
  if (asked && season !== asked) throw badRequest(`There are no team stats for ${asked}.`);
  if (page.error) throw sourceDown();
  if (sp.get("sort") && sort !== sp.get("sort")) throw badRequest(`Can't sort by that. See /api/v1/${program}/stats for the sortable keys.`);
  return { body: { season, sort, data: page.rows.map(teamRowOut), total: page.total, next: page.next }, maxAge: 600 };
});
