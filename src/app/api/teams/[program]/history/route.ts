import type { NextRequest } from "next/server";
import { frcHistory, ftcHistory } from "@/lib/teams/history";

/** One team's rating through a season: /api/teams/frc/history?team=4414&season=2026 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/teams/[program]/history">) {
  const { program } = await ctx.params;
  const sp = req.nextUrl.searchParams;
  const team = Number(sp.get("team"));
  const season = Number(sp.get("season"));
  const ok = Number.isInteger(team) && team > 0 && team < 1_000_000 && Number.isInteger(season) && season >= 2002 && season <= 2100;
  if ((program !== "frc" && program !== "ftc") || !ok) return Response.json({ error: "bad request" }, { status: 400 });
  try {
    const history = await (program === "frc" ? frcHistory(team, season) : ftcHistory(team, season));
    if (!history) return Response.json({ error: "no results" }, { status: 404 });
    return Response.json(history, { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } });
  } catch {
    return Response.json({ error: "The data source didn't respond" }, { status: 502 });
  }
}
