import type { MetadataRoute } from "next";

/**
 * Crawlers may read every page at its plain address. Match pages and filtered or past-season
 * versions ("?year=2014") number in the hundreds of thousands, and loading each one costs us cache
 * writes and requests to the free APIs we rely on. Link previews and Next.js' files have query
 * strings too, so they're allowed by name.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/og/", "/_next/"],
      disallow: ["/api/", "/search", "/*/matches/", "/*?"],
    },
  };
}
