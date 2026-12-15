import { loadEvent } from "@/lib/api/load-event";
import { parseProgram, route } from "@/lib/api/v1";
import { hasPrediction } from "@/lib/event/tabs";
import { predictEvent } from "@/lib/prep/predict-event";

/** Win chances for an event's matches without a score: /api/v1/frc/events/2026hiho/predictions. Empty once it's over. */
export const GET = route(async (_req, ctx: RouteContext<"/api/v1/[program]/events/[id]/predictions">) => {
  const p = await ctx.params;
  const { ev, id, maxAge } = await loadEvent(parseProgram(p.program), p.id);
  if (!hasPrediction(ev)) return { body: { event: id, statsFrom: null, data: [] }, maxAge };
  const { left, season } = await predictEvent(ev);
  const data = left.map((m) => ({
    match: m.slug,
    label: m.label,
    level: m.level,
    redWinChance: m.chance,
    red: { teams: m.red, expectedScore: m.expected.red },
    blue: { teams: m.blue, expectedScore: m.expected.blue },
  }));
  return { body: { event: id, statsFrom: season, data }, maxAge };
});
