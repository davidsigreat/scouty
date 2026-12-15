import { parseListQuery } from "@/lib/teams/filters";
import { frcTeamsPage } from "@/lib/teams/frc";
import { ftcTeamsPage } from "@/lib/teams/ftc";
import { badRequest, parseProgram, parseSeason, route } from "@/lib/api/v1";

/** What the keys in a team list's `stats` mean; they change with each season's game: /api/v1/ftc/stats?season=2025 */
export const GET = route(async (req, ctx: RouteContext<"/api/v1/[program]/stats">) => {
  const program = parseProgram((await ctx.params).program);
  const asked = await parseSeason(req, program);
  const q = parseListQuery((k) => (k === "season" && asked ? String(asked) : null));
  const { season, catalog } = await (program === "frc" ? frcTeamsPage(q, 0) : ftcTeamsPage(q, 0));
  if (asked && season !== asked) throw badRequest(`There are no team stats for ${asked}.`);
  return {
    body: {
      season,
      defaultSort: catalog.defaultSort,
      data: catalog.stats.map((s) => ({ key: s.key, label: s.label, group: s.group, description: s.title ?? null, sortable: s.sortable })),
    },
    maxAge: 3600,
  };
});
