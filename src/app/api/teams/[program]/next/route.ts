import type { NextRequest } from "next/server";
import { parseEventId } from "@/lib/api/format";
import { loadAnyEvent, nextMatch } from "@/lib/teams/next-match";

/** A team's next match at an event, or null: /api/teams/frc/next?team=254&event=2026casnv */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/teams/[program]/next">) {
  const { program } = await ctx.params;
  const team = Number(req.nextUrl.searchParams.get("team"));
  if ((program !== "frc" && program !== "ftc") || !Number.isInteger(team) || team <= 0 || team >= 1_000_000) {
    return Response.json({ error: "bad request" }, { status: 400 });
  }
  const id = parseEventId(program, req.nextUrl.searchParams.get("event") ?? "");
  if (!id) return Response.json({ error: "bad request" }, { status: 400 });
  try {
    const ev = await loadAnyEvent(program, id.season, id.code);
    if (!ev) return Response.json({ error: "no such event" }, { status: 404 });
    return Response.json(await nextMatch(ev, team), { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } });
  } catch {
    return Response.json({ error: "The data source didn't respond" }, { status: 502 });
  }
}
