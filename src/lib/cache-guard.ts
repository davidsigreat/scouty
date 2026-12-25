/**
 * Works around a Next.js bug (seen in 16.5.3, still there in the 16.6 canaries).
 *
 * Vercel's cache marks an entry that's due for a refresh with `revalidate: -1`. If a page is being
 * saved while another request is reading that entry, the page takes over the -1 and visitors get an
 * error page: "Invalid revalidate configuration provided: -1 < 1". So this gives such entries a
 * real, short time instead. It's already over, so Next.js still refreshes the entry.
 */
type Entry = { revalidate: number; timestamp: number };
type Handler = { get: (...args: unknown[]) => Promise<Entry | undefined> };

/** The longest a page saved from an old entry is kept, in seconds. */
const MAX = 60;

export function withValidRevalidate<T extends Entry>(entry: T, now: number): T {
  if (entry.revalidate >= 0) return entry; // 0 is allowed: it means "don't save"
  const age = Math.floor((now - entry.timestamp) / 1000);
  return { ...entry, revalidate: Math.min(MAX, Math.max(1, age - 1)) };
}

const guarded = new WeakSet<Handler>();

/** Wraps the caches the host provides. Returns how many it found: none when running locally. */
export function guardCaches(): number {
  const provided = (globalThis as Record<symbol, unknown>)[Symbol.for("@next/cache-handlers")] as Record<string, Handler | undefined> | undefined;
  const handlers = new Set([provided?.DefaultCache, provided?.RemoteCache].filter((h) => h !== undefined));
  for (const handler of handlers) {
    if (guarded.has(handler) || !Object.isExtensible(handler)) continue;
    const get = handler.get.bind(handler);
    handler.get = async (...args) => {
      const entry = await get(...args);
      return entry && withValidRevalidate(entry, Date.now());
    };
    guarded.add(handler);
  }
  return handlers.size;
}
