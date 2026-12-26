import { connection, type NextRequest } from "next/server";
import { teamNumberIn } from "@/lib/address";
import { parseEventId } from "@/lib/api/format";
import { icsFile, type CalendarEvent } from "@/lib/calendar";
import { loadFrcEvent } from "@/lib/event/frc";
import { loadFtcEvent } from "@/lib/event/ftc";
import { ftcTeam } from "@/lib/ftc-first";
import { currentSeasons, FRC_FIRST_SEASON, FTC_FIRST_SEASON } from "@/lib/seasons";
import { frcTeam } from "@/lib/frc-first";
import { teamEvents } from "@/lib/teams/summary";

type File = { events: CalendarEvent[]; /** A calendar people subscribe to. */ name?: string };

/** One event: /calendar/frc/event/2027hiho.ics or /calendar/ftc/event/2026/CNGUQ1.ics */
async function eventFile(program: "frc" | "ftc", rest: string[]): Promise<File | null> {
  const id = parseEventId(program, rest.join(""));
  if (!id || rest.length !== (program === "frc" ? 1 : 2)) return null;
  const { frc, ftc } = await currentSeasons();
  if (program === "frc" ? id.season < FRC_FIRST_SEASON || id.season > frc + 1 : id.season < FTC_FIRST_SEASON || id.season > ftc) return null;
  const ev = await (program === "frc" ? loadFrcEvent(id.id) : loadFtcEvent(id.season, id.code));
  return ev && { events: [{ path: ev.basePath, name: ev.name, start: ev.start, end: ev.end, where: ev.location }] };
}

/** A team's events this season, and next season's FRC events, which are announced in the fall: /calendar/frc/team/4270.ics */
async function teamFile(program: "frc" | "ftc", number: number): Promise<File | null> {
  const seasons = await currentSeasons();
  const current = seasons[program];
  const team = program === "frc" ? (await frcTeam(number))?.nickname : (await ftcTeam(number, current))?.name;
  if (team === undefined) return null;
  const lists = await Promise.all((program === "frc" ? [current, current + 1] : [current]).map((s) => teamEvents(program, number, s)));
  const P = `${program.toUpperCase()} ${number}`;
  return {
    name: `${P} ${team}`,
    events: lists
      .flat()
      .sort((a, b) => a.start.localeCompare(b.start))
      .map((e) => ({ path: e.href, name: `${P}: ${e.name}`, start: e.start, end: e.end, where: e.where })),
  };
}

/**
 * Calendar files. These aren't under /api because Google Calendar follows robots.txt, which keeps
 * crawlers out of /api. Calendars that subscribe ask again a few times a day, so the CDN keeps each file.
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/calendar/[...path]">) {
  await connection();
  const [program, kind, ...rest] = (await ctx.params).path;
  const last = rest.at(-1) ?? "";
  const missing = () => new Response("No such calendar.", { status: 404, headers: { "Cache-Control": "public, s-maxage=300" } });
  if ((program !== "frc" && program !== "ftc") || !last.endsWith(".ics")) return missing();
  rest[rest.length - 1] = last.slice(0, -4);
  try {
    const number = kind === "team" && rest.length === 1 ? teamNumberIn(rest[0]) : null;
    const file = number ? await teamFile(program, number) : kind === "event" ? await eventFile(program, rest) : null;
    if (!file) return missing();
    return new Response(icsFile(req.nextUrl.origin, file.events, new Date(), file.name), {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `inline; filename="${program}-${rest.join("-")}.ics"`,
        "Cache-Control": "public, max-age=300, s-maxage=21600, stale-while-revalidate=86400",
      },
    });
  } catch (e) {
    // Not an empty calendar: subscribed calendars would remove the events.
    console.error("calendar", req.nextUrl.pathname, e);
    return new Response("The data source didn't respond. Try again in a minute.", { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
