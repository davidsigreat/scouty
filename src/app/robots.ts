import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * Crawlers may read every page at its plain address. Match pages and filtered or past-season
 * versions ("?year=2014") number in the hundreds of thousands, and loading each one costs us cache
 * writes and requests to the free APIs we rely on. Link previews and Next.js' files have query
 * strings too, so they're allowed by name. So are team logos, which search results can show.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/og/", "/_next/", "/api/avatar/"],
        disallow: ["/api/", "/search", "/*/matches/", "/*?"],
      },
      // These only open links that people post, to show a preview.
      { userAgent: ["Twitterbot", "facebookexternalhit", "LinkedInBot"], allow: "/", disallow: "/api/" },
    ],
    sitemap: SITE_URL ? `${SITE_URL}/sitemap.xml` : undefined,
  };
}
