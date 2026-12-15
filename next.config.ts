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
