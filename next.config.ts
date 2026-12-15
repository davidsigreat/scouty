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
