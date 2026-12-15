import "server-only";
import { connection, type NextRequest } from "next/server";
import type { Program } from "@/lib/events/filters";
import { currentSeasons, FRC_FIRST_SEASON, FTC_FIRST_SEASON } from "@/lib/seasons";
import { MissingTbaKeyError } from "@/lib/tba";
import type { TeamId } from "@/lib/team-id";

/** Shared by every /api/v1 route. CORS headers are set in next.config.ts, so they're on every response. */

class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export const badRequest = (message: string) => new ApiError(400, "bad_request", message);
export const notFound = (message: string) => new ApiError(404, "not_found", message);
export const sourceDown = () => new ApiError(502, "source_unavailable", "The data source didn't respond. Try again in a minute.");

const errorResponse = (e: ApiError) =>
  Response.json(
    { error: { code: e.code, message: e.message } },
    { status: e.status, headers: { "Cache-Control": e.status < 500 ? "public, s-maxage=60" : "no-store" } },
  );

type Reply = { body: object; /** Seconds the CDN may keep it. */ maxAge: number };

/** Runs a handler and turns whatever it throws into the API's error format. */
export function route<C>(handler: (req: NextRequest, ctx: C) => Promise<Reply | Response>) {
  return async (req: NextRequest, ctx: C): Promise<Response> => {
    // Outside the try: during a build this stops prerendering by throwing, which must not be caught.
    await connection();
    try {
      const reply = await handler(req, ctx);
      if (reply instanceof Response) return reply;
      const { body, maxAge } = reply;
      return Response.json(body, {
        headers: { "Cache-Control": `public, max-age=${Math.min(maxAge, 60)}, s-maxage=${maxAge}, stale-while-revalidate=${maxAge * 5}` },
      });
    } catch (e) {
      if (e instanceof ApiError) return errorResponse(e);
      if (e instanceof MissingTbaKeyError) return errorResponse(new ApiError(503, "not_configured", "FRC data isn't set up on this server."));
      console.error("api/v1", req.nextUrl.pathname, e);
      return errorResponse(sourceDown());
    }
  };
}

export function parseProgram(value: string): Program {
  if (value === "frc" || value === "ftc") return value;
  throw notFound('Unknown program. Use "frc" or "ftc".');
}

export function parseTeam(value: string): number {
  const n = /^\d{1,6}$/.test(value) ? Number(value) : 0;
  if (!n) throw badRequest("The team must be a number.");
  return n;
}

const listOf = (req: NextRequest, name: string) => (req.nextUrl.searchParams.get(name) ?? "").split(",").map((s) => s.trim()).filter(Boolean);

/** Team numbers separated by commas: ?red=1,2,3 */
export const parseTeamList = (req: NextRequest, name: string): number[] => listOf(req, name).map(parseTeam);

/** Like parseTeamList, but at an event, where a team can have extra robots ("4414B"). */
export function parseTeamIds(req: NextRequest, name: string): TeamId[] {
  const ids = listOf(req, name).map((s) => s.toUpperCase());
  if (!ids.every((s) => /^[1-9]\d{0,5}[B-Z]?$/.test(s))) throw badRequest(`${name} must be team numbers separated by commas.`);
  return ids.map((s) => (/^\d+$/.test(s) ? Number(s) : s));
}

/** A season is the FRC year, or the year an FTC season starts. FRC events are announced a year early. */
export async function seasonRange(program: Program) {
  const { frc, ftc } = await currentSeasons();
  return program === "frc" ? { first: FRC_FIRST_SEASON, current: frc, last: frc + 1 } : { first: FTC_FIRST_SEASON, current: ftc, last: ftc };
}

/** The `season` parameter, or undefined when it's left out. */
export async function parseSeason(req: NextRequest, program: Program): Promise<number | undefined> {
  const raw = req.nextUrl.searchParams.get("season");
  if (raw === null) return undefined;
  const { first, last } = await seasonRange(program);
  const season = /^\d{4}$/.test(raw) ? Number(raw) : 0;
  if (season < first || season > last) throw badRequest(`season must be a year from ${first} to ${last}.`);
  return season;
}

export function parseCount(req: NextRequest, name: string, fallback: number, min: number, max: number): number {
  const raw = req.nextUrl.searchParams.get(name);
  if (raw === null) return fallback;
  const n = /^\d{1,7}$/.test(raw) ? Number(raw) : -1;
  if (n < min || n > max) throw badRequest(`${name} must be a whole number from ${min} to ${max}.`);
  return n;
}
