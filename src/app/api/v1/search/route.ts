import { hitOut } from "@/lib/api/format";
import { badRequest, route } from "@/lib/api/v1";
import { searchPage } from "@/lib/search";
import { SEARCH_LISTS, type SearchList } from "@/lib/search/types";

/** /api/v1/search?type=frc-events&q=hawaii&cursor=20 */
export const GET = route(async (req) => {
  const sp = req.nextUrl.searchParams;
  const type = sp.get("type") as SearchList;
  const q = (sp.get("q") ?? "").trim().slice(0, 100);
  if (!SEARCH_LISTS.includes(type)) throw badRequest(`type must be one of ${SEARCH_LISTS.join(", ")}.`);
  if (!q) throw badRequest("q is required.");
  const { hits, next } = await searchPage(type, q, sp.get("cursor"));
  return { body: { data: hits.map(hitOut), next }, maxAge: 600 };
});
