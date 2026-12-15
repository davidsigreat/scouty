import { notFound, parseProgram, parseTeam, route } from "@/lib/api/v1";
import { teamLogo } from "@/lib/team-logo";

/** The team's logo as an image, for <img src>: /api/v1/frc/teams/254/logo */
export const GET = route(async (_req, ctx: RouteContext<"/api/v1/[program]/teams/[number]/logo">) => {
  const p = await ctx.params;
  const logo = await teamLogo(parseProgram(p.program), parseTeam(p.number));
  if (!logo) throw notFound("This team has no logo.");
  return logo;
});
