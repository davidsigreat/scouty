import type { NextRequest } from "next/server";
import { teamLogo } from "@/lib/team-logo";

const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "public, max-age=86400, s-maxage=86400" } });

/** A team's logo: /api/avatar/frc/254 (FIRST avatar from TBA) or /api/avatar/ftc/8404 (FTCScout). */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/avatar/[program]/[number]">) {
  const { program, number: raw } = await ctx.params;
  const number = Number(raw);
  if ((program !== "frc" && program !== "ftc") || !Number.isInteger(number) || number <= 0 || number > 999999) return missing();
  try {
    return (await teamLogo(program, number)) ?? missing();
  } catch {
    // Upstream down: no logo this time, try again soon.
    return new Response(null, { status: 404, headers: { "Cache-Control": "public, max-age=300" } });
  }
}
