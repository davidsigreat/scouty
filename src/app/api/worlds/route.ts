import type { NextRequest } from "next/server";
import { teamRegionBySlug } from "@/lib/regions/list";
import { currentSeasons } from "@/lib/seasons";
import { worldsIn, worldsPage } from "@/lib/worlds/build";
import { loadWorlds } from "@/lib/worlds/load";

/** One page of the Worlds list: /api/worlds?program=ftc&season=2026&region=hawaii&offset=12 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const program = sp.get("program") === "frc" ? "frc" : "ftc";
  const offset = Math.max(0, Math.floor(Number(sp.get("offset"))) || 0);
  try {
    const list = await loadWorlds(program, Number(sp.get("season")));
    if (!list) return Response.json({ error: "unknown season" }, { status: 404 });
    const { today } = await currentSeasons();
    const page = worldsPage(worldsIn(list, teamRegionBySlug(sp.get("region") ?? "")), today, offset, sp.get("through") ?? "");
    return Response.json(page, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" } });
  } catch (e) {
    return Response.json({ error: (e as Error).message || "Couldn't load the list" }, { status: 502 });
  }
}
