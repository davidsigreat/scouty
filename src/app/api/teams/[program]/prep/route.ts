import type { NextRequest } from "next/server";
import { prepTeam } from "@/lib/prep/load";

/** One team's season for match prediction: /api/teams/ftc/prep?team=22536 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/teams/[program]/prep">) {
  const { program } = await ctx.params;
  const team = Number(req.nextUrl.searchParams.get("team"));
  if ((program !== "frc" && program !== "ftc") || !Number.isInteger(team) || team <= 0 || team >= 1_000_000) {
    return Response.json({ error: "bad request" }, { status: 400 });
  }
  try {
    const found = await prepTeam(program, team);
    if (!found) return Response.json({ error: "no such team" }, { status: 404 });
    return Response.json(found, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" } });
  } catch {
    return Response.json({ error: "The data source didn't respond" }, { status: 502 });
  }
}
