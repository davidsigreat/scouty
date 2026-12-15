import { eventOut } from "@/lib/api/format";
import { loadEvent, loadMatchExtras } from "@/lib/api/load-event";
import { parseProgram, route } from "@/lib/api/v1";
import { currentSeasons } from "@/lib/seasons";

/** Everything about one event: /api/v1/frc/events/2026hiho, /api/v1/ftc/events/2025USHICMP */
export const GET = route(async (_req, ctx: RouteContext<"/api/v1/[program]/events/[id]">) => {
  const p = await ctx.params;
  const program = parseProgram(p.program);
  const [{ ev, id, maxAge }, { today }] = await Promise.all([loadEvent(program, p.id), currentSeasons()]);
  return { body: eventOut(ev, id, today, await loadMatchExtras(program, id)), maxAge };
});
