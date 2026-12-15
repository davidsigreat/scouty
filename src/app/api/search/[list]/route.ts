import type { NextRequest } from "next/server";
import { searchPage } from "@/lib/search";
import { SEARCH_LISTS, type SearchList } from "@/lib/search/types";

/** Next page of a search list, for infinite scroll: /api/search/ftc-events?q=hawaii&cursor=2024:0 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/search/[list]">) {
  const { list } = await ctx.params;
  const sp = req.nextUrl.searchParams;
  const q = (sp.get("q") ?? "").trim().slice(0, 100);
  if (!SEARCH_LISTS.includes(list as SearchList) || !q) return Response.json({ error: "bad request" }, { status: 400 });
  try {
    return Response.json(await searchPage(list as SearchList, q, sp.get("cursor")), {
      headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" },
    });
  } catch {
    return Response.json({ error: "The data source didn't respond" }, { status: 502 });
  }
}
