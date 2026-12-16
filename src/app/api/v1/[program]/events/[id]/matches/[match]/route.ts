import { matchOut } from "@/lib/api/format";
import { loadEvent, loadMatchExtras } from "@/lib/api/load-event";
import { notFound, parseProgram, route } from "@/lib/api/v1";
import { loadFrcMatch, loadFtcMatch } from "@/lib/event/match";

/** One match with its full scoring breakdown: /api/v1/frc/events/2026hiho/matches/qm1 */
export const GET = route(async (_req, ctx: RouteContext<"/api/v1/[program]/events/[id]/matches/[match]">) => {
  const p = await ctx.params;
  const program = parseProgram(p.program);
  const { ev, id, maxAge } = await loadEvent(program, p.id);
  const m = ev.matches.find((x) => x.slug === p.match.toLowerCase());
  if (!m) throw notFound("No such match. The event's match list has their ids.");
  const [detail, extras] = await Promise.all([
    program === "frc" ? loadFrcMatch(`${id}_${m.slug}`) : loadFtcMatch(Number(id.slice(0, 4)), id.slice(4), Number(m.slug)),
    loadMatchExtras(program, id),
  ]);
  if (!detail) throw notFound("No such match. The event's match list has their ids.");
  const pred = detail.prediction;
  return {
    body: {
      ...matchOut(m, id, ev.bonusLabels, extras[m.slug]),
      title: detail.title,
      time: m.time ?? detail.time,
      winner: detail.winner,
      breakdown: detail.breakdown,
      prediction: pred && { redWinChance: pred.redWinProb, redScore: pred.redScore, blueScore: pred.blueScore },
    },
    maxAge,
  };
});
