import type { NextRequest } from "next/server";
import { parseEventFilters } from "@/lib/events/filters";
import { eventsPage } from "@/lib/events/list";

/** One page of the events list: /api/events?program=frc&season=2025&region=hawaii&month=2026-03&offset=30 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const month = sp.get("month") ?? "";
  const offset = Math.max(0, Math.floor(Number(sp.get("offset"))) || 0);
  try {
    const page = await eventsPage(parseEventFilters((k) => sp.get(k)), /^\d{4}-\d{2}$/.test(month) ? month : "", offset);
    return Response.json(page, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" } });
  } catch (e) {
    return Response.json({ error: (e as Error).message || "Couldn't load events" }, { status: 502 });
  }
}
