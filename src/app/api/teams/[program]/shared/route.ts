import type { NextRequest } from "next/server";
import { teamNumberIn } from "@/lib/address";
import { frcShared, ftcShared } from "@/lib/teams/shared";

/** Every match two teams have been in together: /api/teams/frc/shared?teams=359,4270. The lower number goes first, so each pair has one saved copy. */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/teams/[program]/shared">) {
  const { program } = await ctx.params;
  const teams = (req.nextUrl.searchParams.get("teams") ?? "").split(",").map(teamNumberIn);
  const [a, b] = teams;
  if ((program !== "frc" && program !== "ftc") || teams.length !== 2 || !a || !b || a >= b) return Response.json({ error: "bad request" }, { status: 400 });
  try {
    const found = await (program === "frc" ? frcShared(a, b) : ftcShared(a, b));
    if (!found) return Response.json({ error: "no such team" }, { status: 404, headers: { "Cache-Control": "public, s-maxage=600" } });
    const { busy, ...history } = found;
    return Response.json(history, { headers: { "Cache-Control": `public, s-maxage=${busy ? 300 : 21600}, stale-while-revalidate=86400` } });
  } catch (e) {
    console.error("shared", program, a, b, e);
    return Response.json({ error: "The data source didn't respond" }, { status: 502 });
  }
}
