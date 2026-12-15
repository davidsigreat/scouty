import type { NextRequest } from "next/server";
import { pageEvents, seasonEvents } from "@/lib/events/list";

/** One page of a season's events, for the events list: /api/events/frc?season=2026&month=2026-03&offset=30 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/events/[program]">) {
  const { program } = await ctx.params;
  if (program !== "frc" && program !== "ftc") return Response.json({ error: "unknown program" }, { status: 404 });
  const sp = req.nextUrl.searchParams;
  const season = Number(sp.get("season"));
  if (!Number.isInteger(season) || season < 1992 || season > 2100) return Response.json({ error: "bad season" }, { status: 400 });
  const month = sp.get("month") ?? "";
  const type = sp.get("type") ?? "";
  const offset = Math.max(0, Number(sp.get("offset")) || 0);
  try {
    const rows = await seasonEvents(program, season);
    const page = pageEvents(rows, { q: (sp.get("q") ?? "").slice(0, 100), month: /^\d{4}-\d{2}$/.test(month) ? month : "", type: /^[A-Z]{2,3}$/.test(type) ? type : "" }, offset);
    return Response.json(page, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" } });
  } catch (e) {
    return Response.json({ error: (e as Error).message || "Couldn't load events" }, { status: 502 });
  }
}
