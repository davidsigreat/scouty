import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";
import { attempt } from "@/components/ui";
import { REGIONS, regionBySlug } from "@/lib/regions/list";
import { regionTeams } from "@/lib/regions/load";
import { SITE_URL } from "@/lib/site";

const PAGES = ["", "/events", "/teams", "/regions", "/worlds", "/about", "/developers", "/frc/match-prediction", "/ftc/match-prediction", "/frc/compare", "/ftc/compare", "/privacy"];

/**
 * Teams that are listed too: the strongest `top` in each program, from a region or from everywhere (null). Crawlers open
 * every page listed here and each costs hosting usage, so add teams a few at a time.
 */
const TEAMS_FROM = [
  { region: null, top: 50 },
  { region: "hawaii", top: 200 },
];

/** Pages for search engines to find. Most team links on the site name a season, and robots.ts keeps crawlers off those. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("days");

  const lists = await Promise.all(
    TEAMS_FROM.flatMap(({ region, top }) =>
      (["frc", "ftc"] as const).map(async (program) => {
        const res = await attempt(regionTeams(region ? regionBySlug(region) : null, program, top));
        return { failed: Boolean(res.error), paths: (res.data?.rows ?? []).map((t) => `/${program}/team/${t.n}`) };
      }),
    ),
  );
  // Leave out teams that didn't load, and try again soon.
  if (lists.some((l) => l.failed)) cacheLife("minutes");

  // A Hawaii team can also be in the top 50.
  const paths = new Set([...PAGES, ...REGIONS.map((r) => `/region/${r.slug}`), ...lists.flatMap((l) => l.paths)]);
  return [...paths].map((path) => ({ url: `${SITE_URL ?? "http://localhost:3000"}${path}` }));
}
