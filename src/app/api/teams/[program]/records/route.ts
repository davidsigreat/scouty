import type { NextRequest } from "next/server";
import { currentSeasons, FTC_FIRST_SEASON } from "@/lib/seasons";
import { PAGE_SIZE } from "@/lib/teams/filters";
import { ftcSeasonSummary } from "@/lib/teams/ftc-record";
import type { WLT } from "@/lib/teams/record";

/**
 * Season records for a page of the FTC team list: /api/teams/ftc/records?season=2025&teams=20265,9879
 * Teams that couldn't be loaded are left out; null means no official matches. FRC's list already has records.
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/teams/[program]/records">) {
  const { program } = await ctx.params;
  const sp = req.nextUrl.searchParams;
  const season = Number(sp.get("season"));
  const teams = [...new Set((sp.get("teams") ?? "").split(",").map(Number))];
  const ok =
    program === "ftc" &&
    Number.isInteger(season) &&
    season >= FTC_FIRST_SEASON &&
    season <= (await currentSeasons()).ftc &&
    teams.length <= PAGE_SIZE &&
    teams.every((n) => Number.isInteger(n) && n > 0 && n < 1_000_000);
  if (!ok) return Response.json({ error: "bad request" }, { status: 400 });

  const results = await Promise.allSettled(teams.map(async (n) => (await ftcSeasonSummary(n, season)).record));
  const records: Record<number, WLT | null> = {};
  results.forEach((r, i) => {
    if (r.status === "fulfilled") records[teams[i]] = r.value;
  });
  const complete = results.every((r) => r.status === "fulfilled");
  return Response.json(records, {
    headers: { "Cache-Control": complete ? "public, s-maxage=600, stale-while-revalidate=3600" : "no-store" },
  });
}
