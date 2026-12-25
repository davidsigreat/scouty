import { guardCaches } from "@/lib/cache-guard";

/** Next.js runs this once, when a server starts. */
export function register() {
  const found = guardCaches();
  // On Vercel there's always a cache to guard. If there isn't, the workaround stopped working.
  if (!found && process.env.VERCEL && process.env.NEXT_PHASE !== "phase-production-build") console.warn("cache-guard: no cache found to guard");
}
