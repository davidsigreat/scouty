import { eventIdFromHref, eventStatus, historyOut, matchOut } from "@/lib/api/format";
import { loadEvent, loadMatchExtras } from "@/lib/api/load-event";
import { notFound, parseProgram, parseSeason, parseTeam, route, seasonRange } from "@/lib/api/v1";
import { currentSeasons } from "@/lib/seasons";
import { frcHistory, ftcHistory } from "@/lib/teams/history";
import { teamEvents } from "@/lib/teams/summary";

/** /api/v1/ftc/teams/22536/{events|matches|history}?season=2025. The season defaults to the current one. */
export const GET = route(async (req, ctx: RouteContext<"/api/v1/[program]/teams/[number]/[part]">) => {
  const p = await ctx.params;
  const program = parseProgram(p.program);
  const team = parseTeam(p.number);
  const season = (await parseSeason(req, program)) ?? (await seasonRange(program)).current;

  if (p.part === "history") {
    const history = await (program === "frc" ? frcHistory(team, season) : ftcHistory(team, season));
    return { body: { season, data: history ? historyOut(history) : [] }, maxAge: 600 };
  }
  if (p.part !== "events" && p.part !== "matches") throw notFound("No such endpoint. See /api/v1 for the list.");

  const { today } = await currentSeasons();
  const events = (await teamEvents(program, team, season)).sort((a, b) => a.start.localeCompare(b.start));
  if (p.part === "events") {
    const data = events.map((e) => ({
      id: eventIdFromHref(e.href),
      name: e.name,
      start: e.start.slice(0, 10),
      end: e.end.slice(0, 10),
      status: eventStatus(e.start, e.end, today),
    }));
    return { body: { season, data }, maxAge: 300 };
  }

  // Events that haven't started have no matches to load.
  const played = events.filter((e) => !e.noMatches && eventStatus(e.start, e.end, today) !== "upcoming");
  const loaded = await Promise.all(
    played.map(async (e) => {
      const id = eventIdFromHref(e.href);
      const [event, extras] = await Promise.all([loadEvent(program, id), loadMatchExtras(program, id)]);
      return { ...event, extras };
    }),
  );
  const data = loaded.flatMap(({ ev, id, extras }) =>
    ev.matches.filter((m) => m.red.includes(team) || m.blue.includes(team)).map((m) => matchOut(m, id, ev.bonusLabels, extras[m.slug])),
  );
  return { body: { season, data }, maxAge: loaded.some((l) => l.ev.live) ? 60 : 300 };
});
