"use client";

import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

/** Drop the query string and hash: /search?q=… holds what the visitor typed. */
function withoutQuery<E extends { url: string }>(event: E): E {
  return { ...event, url: event.url.split(/[?#]/)[0] };
}

/** Vercel Web Analytics (page views) and Speed Insights (load times). Described on /privacy. */
export function VercelMetrics() {
  return (
    <>
      <Analytics beforeSend={withoutQuery} />
      <SpeedInsights beforeSend={withoutQuery} />
    </>
  );
}
