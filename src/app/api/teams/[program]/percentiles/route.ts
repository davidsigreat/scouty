import type { NextRequest } from "next/server";
import { frcCutoffs } from "@/lib/teams/frc";
import { ftcCutoffs } from "@/lib/teams/ftc";

/** Percentile cutoffs per stat: /api/teams/ftc/percentiles?season=2025&view=breakdown */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/teams/[program]/percentiles">) {
  const { program } = await ctx.params;
  const sp = req.nextUrl.searchParams;
  const season = Number(sp.get("season"));
  if ((program !== "frc" && program !== "ftc") || !Number.isInteger(season) || season < 2002 || season > 2100) {
    return Response.json({ error: "bad request" }, { status: 400 });
  }
  try {
    const cutoffs = program === "frc" ? await frcCutoffs(season) : await ftcCutoffs(season, sp.get("view") === "breakdown");
    return Response.json(cutoffs, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
  } catch {
    return Response.json({ error: "The data source didn't respond" }, { status: 502 });
  }
}
