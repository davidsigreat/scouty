import type { NextRequest } from "next/server";
import { teamCard } from "@/lib/teams/summary";

/** One My Teams card: /api/teams/frc/card?team=4270 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/teams/[program]/card">) {
  const { program } = await ctx.params;
  const team = Number(req.nextUrl.searchParams.get("team"));
  if ((program !== "frc" && program !== "ftc") || !Number.isInteger(team) || team <= 0 || team >= 1_000_000) {
    return Response.json({ error: "bad request" }, { status: 400 });
  }
  try {
    const card = await teamCard(program, team);
    if (!card) return Response.json({ error: "no such team" }, { status: 404 });
    return Response.json(card, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=600" } });
  } catch {
    return Response.json({ error: "The data source didn't respond" }, { status: 502 });
  }
}
