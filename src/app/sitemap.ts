import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";
import { attempt } from "@/components/ui";
import { REGIONS, regionBySlug } from "@/lib/regions/list";
import { regionTeams } from "@/lib/regions/load";
import { SITE_URL } from "@/lib/site";

const PAGES = ["", "/events", "/teams", "/regions", "/worlds", "/about", "/developers", "/frc/match-prediction", "/ftc/match-prediction", "/frc/compare", "/ftc/compare", "/privacy"];

/** Regions whose teams are listed too. Crawlers open every page listed here and each costs hosting usage, so add regions a few at a time. */
const TEAMS_FROM = ["hawaii"];

/** Pages for search engines to find. Most team links on the site name a season, and robots.ts keeps crawlers off those. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("days");

  const lists = await Promise.all(
    TEAMS_FROM.flatMap((slug) =>
      (["frc", "ftc"] as const).map(async (program) => {
        const res = await attempt(regionTeams(regionBySlug(slug), program, 200));
        return { failed: Boolean(res.error), paths: (res.data?.rows ?? []).map((t) => `/${program}/team/${t.n}`) };
      }),
    ),
  );
  // Leave out teams that didn't load, and try again soon.
  if (lists.some((l) => l.failed)) cacheLife("minutes");

  const paths = [...PAGES, ...REGIONS.map((r) => `/region/${r.slug}`), ...lists.flatMap((l) => l.paths)];
  return paths.map((path) => ({ url: `${SITE_URL ?? "http://localhost:3000"}${path}` }));
}
