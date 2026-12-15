import type { NextRequest } from "next/server";
import { parseListQuery } from "@/lib/teams/filters";
import { packPage } from "@/lib/teams/pack";
import { frcTeamsPage } from "@/lib/teams/frc";
import { ftcTeamsPage } from "@/lib/teams/ftc";

/** Next page of a season team list, for infinite scroll: /api/teams/frc?country=USA&state=CA&offset=50 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/teams/[program]">) {
  const { program } = await ctx.params;
  const sp = req.nextUrl.searchParams;
  const q = parseListQuery((k) => sp.get(k));
  const offset = Math.max(0, Number(sp.get("offset")) || 0);

  let page;
  if (program === "frc") page = (await frcTeamsPage(q, offset)).page;
  else if (program === "ftc") page = (await ftcTeamsPage(q, offset)).page;
  else return Response.json({ error: "unknown program" }, { status: 404 });

  return Response.json(packPage(page), {
    status: page.error ? 502 : 200,
    headers: page.error ? {} : { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" },
  });
}
