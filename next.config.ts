import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  redirects: () => [
    // The page's first name.
    { source: "/:program(frc|ftc)/match-prep", destination: "/:program/match-prediction", permanent: true },
    // FRC and FTC used to have separate lists. Filters in the address are passed along.
    { source: "/:program(frc|ftc)/:list(events|teams)", destination: "/:list?program=:program", permanent: true },
  ],
  headers: () => [
    // Other sites can't show these pages in a frame, or keep hold of a window they open here.
    { source: "/:path*", headers: [{ key: "X-Frame-Options", value: "DENY" }, { key: "Cross-Origin-Opener-Policy", value: "same-origin" }] },
    // Browsers trust the file type we send instead of guessing, and tell other sites only our address, never a search query (as in layout.tsx).
    { source: "/:path*", headers: [{ key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin" }] },
    // Flags don't change, so browsers can keep them instead of asking again.
    { source: "/flags/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    // The public API can be called from any site. It only serves public data and never reads cookies.
    { source: "/api/v1/:path*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }, { key: "Access-Control-Allow-Methods", value: "GET, HEAD, OPTIONS" }, { key: "Access-Control-Allow-Headers", value: "*" }] },
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
