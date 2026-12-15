import { eventRowOut } from "@/lib/api/format";
import { badRequest, parseCount, parseProgram, parseSeason, route, seasonRange } from "@/lib/api/v1";
import { matches, parseEventFilters } from "@/lib/events/filters";
import { eventsWhere } from "@/lib/events/list";
import { currentSeasons } from "@/lib/seasons";

/**
 * A season's events by date: /api/v1/frc/events?season=2026&region=hawaii&status=past&type=RG&q=kona&limit=100&offset=0
 * Unlike the site's own list, an FRC season here is the FRC year, as everywhere else in the API.
 */
export const GET = route(async (req, ctx: RouteContext<"/api/v1/[program]/events">) => {
  const program = parseProgram((await ctx.params).program);
  const sp = req.nextUrl.searchParams;
  const season = (await parseSeason(req, program)) ?? (await seasonRange(program)).current;
  const limit = parseCount(req, "limit", 100, 1, 500);
  const offset = parseCount(req, "offset", 0, 0, 1_000_000);

  const get = (k: string) => (k === "program" ? program : k === "type" ? sp.get(k)?.toUpperCase() : sp.get(k));
  const filters = parseEventFilters(get);
  for (const k of ["type", "region", "status"] as const) if (sp.get(k) && !filters[k]) throw badRequest(`${k} isn't valid.`);

  const { today } = await currentSeasons();
  const found = (await eventsWhere(program, season, () => true)).filter((e) => matches(e, filters, today));
  const end = offset + limit;
  return {
    body: { season, data: found.slice(offset, end).map((e) => eventRowOut(e, today)), total: found.length, next: end < found.length ? end : null },
    maxAge: 300,
  };
});
