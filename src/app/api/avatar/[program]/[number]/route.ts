import type { NextRequest } from "next/server";
import { ftcTeamAvatar } from "@/lib/ftcscout";
import { currentSeasons } from "@/lib/seasons";
import { tbaTeamAvatar } from "@/lib/tba";

const LONG = "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000";
const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "public, max-age=86400, s-maxage=86400" } });

/** A team's logo: /api/avatar/frc/254 (FIRST avatar from TBA) or /api/avatar/ftc/8404 (FTCScout). */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/avatar/[program]/[number]">) {
  const { program, number: raw } = await ctx.params;
  const number = Number(raw);
  if (!Number.isInteger(number) || number <= 0 || number > 999999) return missing();
  try {
    if (program === "frc") {
      const { frc } = await currentSeasons();
      const dataUrl = await tbaTeamAvatar(number, frc);
      if (!dataUrl) return missing();
      const bytes = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
      return new Response(bytes, { headers: { "Content-Type": "image/png", "Cache-Control": LONG } });
    }
    if (program === "ftc") {
      const url = await ftcTeamAvatar(number);
      if (!url || !url.startsWith("https://")) return missing();
      return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": LONG } });
    }
  } catch {
    // Upstream down: no logo this time, try again soon.
    return new Response(null, { status: 404, headers: { "Cache-Control": "public, max-age=300" } });
  }
  return missing();
}
