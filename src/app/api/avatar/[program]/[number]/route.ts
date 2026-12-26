import type { NextRequest } from "next/server";
import { teamLogo } from "@/lib/team-logo";

/** Most teams without a logo never get one, so the CDN keeps this answer for days and then checks again in the background. */
const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "public, max-age=86400, s-maxage=259200, stale-while-revalidate=2592000" } });

/** A team's logo: /api/avatar/frc/254 (FIRST avatar; ?year=2019 for that season's) or /api/avatar/ftc/8404 (FIRST's event portal). */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/avatar/[program]/[number]">) {
  const { program, number: raw } = await ctx.params;
  const number = Number(raw);
  if ((program !== "frc" && program !== "ftc") || !Number.isInteger(number) || number <= 0 || number > 999999) return missing();
  const year = req.nextUrl.searchParams.get("year") ?? "";
  try {
    return (await teamLogo(program, number, /^\d{4}$/.test(year) ? Number(year) : undefined)) ?? missing();
  } catch {
    // Upstream down: no logo this time, try again soon.
    return new Response(null, { status: 404, headers: { "Cache-Control": "public, max-age=300" } });
  }
}
