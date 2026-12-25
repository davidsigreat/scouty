import type { NextRequest } from "next/server";
import { raceIndex } from "@/lib/race/build";
import { loadRace } from "@/lib/race/load";

/** Every team in a season's race, for finding one that's in another group: /api/race?season=2026 */
export async function GET(req: NextRequest) {
  try {
    const boards = await loadRace(Number(req.nextUrl.searchParams.get("season")));
    if (!boards) return Response.json({ error: "There's no race for that season" }, { status: 404 });
    return Response.json(raceIndex(boards), { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
  } catch (e) {
    return Response.json({ error: (e as Error).message || "Couldn't load the race" }, { status: 502 });
  }
}
