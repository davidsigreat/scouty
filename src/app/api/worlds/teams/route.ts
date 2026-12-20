import type { NextRequest } from "next/server";
import { worldsTeams } from "@/lib/worlds/build";
import { loadWorlds } from "@/lib/worlds/load";

/** The numbers of the teams that earned a Worlds spot, for the stars: /api/worlds/teams?program=ftc&season=2026. Empty for seasons without a list. */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const program = sp.get("program") === "frc" ? "frc" : "ftc";
  try {
    const list = await loadWorlds(program, Number(sp.get("season")));
    return Response.json(list ? worldsTeams(list) : [], { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" } });
  } catch (e) {
    return Response.json({ error: (e as Error).message || "Couldn't load the list" }, { status: 502 });
  }
}
