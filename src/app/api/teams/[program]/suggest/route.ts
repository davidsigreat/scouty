import type { NextRequest } from "next/server";
import { suggest } from "@/lib/prep/load";

/** Teams whose number starts with `q`, for the match prediction inputs: /api/teams/frc/suggest?q=42 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/teams/[program]/suggest">) {
  const { program } = await ctx.params;
  if (program !== "frc" && program !== "ftc") return Response.json({ error: "unknown program" }, { status: 404 });
  const q = req.nextUrl.searchParams.get("q") ?? "";
  if (!/^[1-9]\d{0,5}$/.test(q)) return Response.json({ error: "bad number" }, { status: 400 });
  try {
    return Response.json(await suggest(program, q), { headers: { "Cache-Control": "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400" } });
  } catch {
    return Response.json({ error: "The data source didn't respond" }, { status: 502 });
  }
}
