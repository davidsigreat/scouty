import { EVENT_PARTS, eventPartOut, type EventPart } from "@/lib/api/format";
import { loadEvent, loadMatchExtras } from "@/lib/api/load-event";
import { notFound, parseProgram, route } from "@/lib/api/v1";

/** One part of an event: /api/v1/frc/events/2026hiho/{teams|matches|rankings|alliances|awards} */
export const GET = route(async (_req, ctx: RouteContext<"/api/v1/[program]/events/[id]/[part]">) => {
  const p = await ctx.params;
  const program = parseProgram(p.program);
  if (!EVENT_PARTS.includes(p.part as EventPart)) throw notFound("No such endpoint. See /api/v1 for the list.");
  const { ev, id, maxAge } = await loadEvent(program, p.id);
  const extras = p.part === "matches" ? await loadMatchExtras(program, id) : {};
  return { body: { event: id, data: eventPartOut(ev, id, p.part as EventPart, extras) }, maxAge };
});
