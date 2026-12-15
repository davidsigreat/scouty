import { badRequest, notFound, parseProgram, parseTeamList, route } from "@/lib/api/v1";
import { prepSeason, prepTeam } from "@/lib/prep/load";
import { ALLIANCE_SIZE, allianceSum, winChance, type PrepTeam } from "@/lib/prep/predict";

/** Who would win between any two alliances: /api/v1/frc/predict?red=254,1678,971&blue=359,4270,2443 */
export const GET = route(async (req, ctx: RouteContext<"/api/v1/[program]/predict">) => {
  const program = parseProgram((await ctx.params).program);
  const size = ALLIANCE_SIZE[program];
  const red = parseTeamList(req, "red");
  const blue = parseTeamList(req, "blue");
  if (red.length !== size || blue.length !== size) throw badRequest(`red and blue each need ${size} team numbers, such as red=1,2${size === 3 ? ",3" : ""}.`);
  if (new Set([...red, ...blue]).size !== size * 2) throw badRequest("A team can only be in the match once.");

  const load = async (n: number) => {
    const t = await prepTeam(program, n);
    if (!t) throw notFound(`No such team: ${n}.`);
    return t;
  };
  const [season, reds, blues] = await Promise.all([prepSeason(program), Promise.all(red.map(load)), Promise.all(blue.map(load))]);
  const side = (teams: PrepTeam[]) => ({
    expectedScore: allianceSum(teams, "total"),
    teams: teams.map((t) => ({ number: t.team, name: t.name, record: t.record, stats: t.v })),
  });
  const [r, b] = [side(reds), side(blues)];
  return { body: { statsFrom: season.label, redWinChance: winChance(program, r.expectedScore, b.expectedScore, season.spread), red: r, blue: b }, maxAge: 300 };
});
