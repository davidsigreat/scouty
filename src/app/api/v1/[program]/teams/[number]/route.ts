import { teamSummaryOut } from "@/lib/api/format";
import { notFound, parseProgram, parseSeason, parseTeam, route } from "@/lib/api/v1";
import { teamSummary } from "@/lib/teams/summary";

/** A team's record and rating: /api/v1/frc/teams/4270?season=2026. Without a season, the latest it played in. */
export const GET = route(async (req, ctx: RouteContext<"/api/v1/[program]/teams/[number]">) => {
  const p = await ctx.params;
  const program = parseProgram(p.program);
  const team = await teamSummary(program, parseTeam(p.number), await parseSeason(req, program));
  if (!team) throw notFound("No such team.");
  return { body: teamSummaryOut(team, req.nextUrl.origin), maxAge: 300 };
});
